import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface VideoProbeInfo {
  durationSec: number | null;
  videoCodec: string | null;
  audioCodec: string | null;
  width: number | null;
  height: number | null;
  faststartOk: boolean | null;
}

interface FfprobeOutput {
  format?: { duration?: string };
  streams?: Array<{
    codec_type?: string;
    codec_name?: string;
    width?: number;
    height?: number;
  }>;
}

/**
 * Checks whether the MP4 'moov' atom appears before 'mdat' so browsers can start playback immediately.
 */
export async function checkMp4Faststart(filePath: string): Promise<boolean | null> {
  let handle: fs.FileHandle | null = null;
  try {
    handle = await fs.open(filePath, 'r');
    const stat = await handle.stat();
    let offset = 0;
    const header = Buffer.alloc(16);

    for (let step = 0; step < 64 && offset + 8 <= stat.size; step++) {
      const { bytesRead } = await handle.read(header, 0, 16, offset);
      if (bytesRead < 8) break;

      const size32 = header.readUInt32BE(0);
      const atomType = header.toString('ascii', 4, 8);

      if (atomType === 'moov') return true;
      if (atomType === 'mdat') return false;

      let boxSize: number;
      if (size32 === 1) {
        if (bytesRead < 16) break;
        boxSize = Number(header.readBigUInt64BE(8));
      } else if (size32 === 0) {
        break;
      } else {
        boxSize = size32;
      }

      if (boxSize < 8) break;
      offset += boxSize;
    }

    return null;
  } catch {
    return null;
  } finally {
    await handle?.close();
  }
}

export async function probeVideoFile(filePath: string): Promise<VideoProbeInfo> {
  const [faststartOk, probeResult] = await Promise.all([
    checkMp4Faststart(filePath),
    execFileAsync(
      'ffprobe',
      ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', filePath],
      { timeout: 15000 },
    ).catch(() => null),
  ]);

  if (!probeResult) {
    return {
      durationSec: null,
      videoCodec: null,
      audioCodec: null,
      width: null,
      height: null,
      faststartOk,
    };
  }

  try {
    const parsed = JSON.parse(probeResult.stdout) as FfprobeOutput;
    const videoStream = parsed.streams?.find((s) => s.codec_type === 'video');
    const audioStream = parsed.streams?.find((s) => s.codec_type === 'audio');
    const durationNum = parsed.format?.duration ? Number(parsed.format.duration) : null;

    return {
      durationSec: durationNum && Number.isFinite(durationNum) ? Math.round(durationNum) : null,
      videoCodec: videoStream?.codec_name ?? null,
      audioCodec: audioStream?.codec_name ?? null,
      width: typeof videoStream?.width === 'number' ? videoStream.width : null,
      height: typeof videoStream?.height === 'number' ? videoStream.height : null,
      faststartOk,
    };
  } catch {
    return {
      durationSec: null,
      videoCodec: null,
      audioCodec: null,
      width: null,
      height: null,
      faststartOk,
    };
  }
}
