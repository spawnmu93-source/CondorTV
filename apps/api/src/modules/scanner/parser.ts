import path from 'node:path';

export interface ParsedMovieName {
  title: string;
  year: number | null;
}

export interface ParsedEpisodeName {
  seriesTitle: string;
  year: number | null;
  seasonNumber: number;
  episodeNumber: number;
}

const NOISE_REGEX =
  /\b(1080p|720p|2160p|4k|uhd|hdr|bluray|bdrip|brrip|webrip|web-dl|webdl|hdtv|dvdrip|x264|x265|h264|h265|hevc|aac|ac3|eac3|dts|latino|lat|esp|castellano|sub|dual|mp4|mkv|avi|remux)\b/gi;

function cleanMediaTitle(raw: string): { title: string; year: number | null } {
  let text = raw.replace(/\.[a-zA-Z0-9]{2,4}$/, '');

  // Look for year in parentheses or standalone: "Inception (2010)" or "Inception.2010"
  let year: number | null = null;
  const parenYear = /\((\d{4})\)/.exec(text);
  if (parenYear) {
    const candidate = Number(parenYear[1]);
    if (candidate >= 1900 && candidate <= 2035) {
      year = candidate;
      text = text.slice(0, parenYear.index).trim() || text.replace(parenYear[0], ' ');
    }
  } else {
    const dotYear = /[\s._-]+(19\d{2}|20[0-3]\d)(?:[\s._-]|$)/.exec(text);
    if (dotYear) {
      year = Number(dotYear[1]);
      text = text.slice(0, dotYear.index).trim();
    }
  }

  text = text
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/[._]+/g, ' ')
    .replace(NOISE_REGEX, ' ')
    .replace(/\s*-\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();

  return { title: text, year };
}

const GENERIC_FILENAMES = new Set(['movie', 'pelicula', 'film', 'video', 'main']);

export function parseMovieFilename(relativePath: string): ParsedMovieName {
  const parts = relativePath.split(/[\\/]+/).filter(Boolean);
  const fileBase = parts[parts.length - 1] ?? relativePath;
  const parsedFile = cleanMediaTitle(fileBase);

  // If file is inside a folder (e.g. "Inception (2010)/movie.mp4") or lacks year, prefer folder metadata
  if (parts.length >= 2) {
    const parentFolder = parts[parts.length - 2] ?? '';
    const parsedFolder = cleanMediaTitle(parentFolder);
    if (
      parsedFolder.title &&
      (GENERIC_FILENAMES.has(parsedFile.title.toLowerCase()) ||
        (!parsedFile.year && parsedFolder.year))
    ) {
      return parsedFolder;
    }
  }

  return parsedFile;
}

const SEASON_DIR_REGEX = /^(?:season|temporada|temp|s)\s*0*(\d{1,2})$/i;

export function parseEpisodeFilename(relativePath: string): ParsedEpisodeName | null {
  const parts = relativePath.split(/[\\/]+/).filter(Boolean);
  const fileBase = parts[parts.length - 1] ?? relativePath;

  let seasonNumber: number | null = null;
  let episodeNumber: number | null = null;
  let cutIndex = fileBase.length;

  // Match S01E02 or s1e2
  const sxeMatch = /[.\s_-]?[sS](\d{1,2})[eE](\d{1,3})/.exec(fileBase);
  if (sxeMatch) {
    seasonNumber = Number(sxeMatch[1]);
    episodeNumber = Number(sxeMatch[2]);
    cutIndex = sxeMatch.index;
  } else {
    // Match 1x02
    const xMatch = /[.\s_-]?(\d{1,2})x(\d{1,3})/.exec(fileBase);
    if (xMatch) {
      seasonNumber = Number(xMatch[1]);
      episodeNumber = Number(xMatch[2]);
      cutIndex = xMatch.index;
    }
  }

  // Fallback: Season 01/02 - Episodio.mp4
  if (seasonNumber === null && parts.length >= 2) {
    const parentDir = parts[parts.length - 2] ?? '';
    const seasonDirMatch = SEASON_DIR_REGEX.exec(parentDir);
    const epOnlyMatch = /^(?:ep|cap|e)?\s*0*(\d{1,3})\b/i.exec(fileBase);
    if (seasonDirMatch && epOnlyMatch) {
      seasonNumber = Number(seasonDirMatch[1]);
      episodeNumber = Number(epOnlyMatch[1]);
      cutIndex = 0;
    }
  }

  if (seasonNumber === null || episodeNumber === null) {
    return null;
  }

  // Determine series name from parent folders (skipping "Season XX" folder)
  let rawSeriesName = '';
  if (parts.length >= 2) {
    const parent = parts[parts.length - 2] ?? '';
    if (SEASON_DIR_REGEX.test(parent) && parts.length >= 3) {
      rawSeriesName = parts[parts.length - 3] ?? '';
    } else if (!SEASON_DIR_REGEX.test(parent)) {
      rawSeriesName = parent;
    }
  }

  if (!rawSeriesName && cutIndex > 0) {
    rawSeriesName = fileBase.slice(0, cutIndex);
  }

  const cleaned = cleanMediaTitle(rawSeriesName);
  if (!cleaned.title) {
    return null;
  }

  return {
    seriesTitle: cleaned.title,
    year: cleaned.year,
    seasonNumber,
    episodeNumber,
  };
}
