// Verified release structure keyed by the existing catalogue ID.
// Parts are not a separate season or a separately rated catalogue entry.
export const seriesParts = Object.freeze({
  '65502': {
    parts: [
      {number: 1, episodes: 8, year: 2022, released: '2022-12-30'},
      {number: 2, episodes: 8, year: 2023, released: '2023-03-10'}
    ],
    aliases: ['Слава 1', 'Слава 2', 'Слава часть 1', 'Слава часть 2', 'Слава: часть 1', 'Слава: часть 2',
      'The Glory 1', 'The Glory 2', 'The Glory Part 1', 'The Glory Part 2', 'The Glory: Part 1', 'The Glory: Part 2'],
    source: 'https://about.netflix.com/en/news/the-glory-part-2-behind-the-scenes',
    episodesSource: 'https://www.netflix.com/tudum/articles/the-glory-season-1-release-date-cast-news'
  }
});
const russianCount = (n, one, few, many) => n % 100 >= 11 && n % 100 <= 14 ? many : n % 10 === 1 ? one : n % 10 >= 2 && n % 10 <= 4 ? few : many;
export function partEpisodeLabel(n) {
  return n+' '+russianCount(n,'серия','серии','серий');
}
export function seriesPartsLabel(film) {
  const partInfo=seriesParts[film.id];
  if (!partInfo?.parts.length) return '';
  const count=partInfo.parts.length;
  return count+' '+russianCount(count,'часть','части','частей')+' · '+partEpisodeLabel(partInfo.parts.reduce((n,p)=>n+p.episodes,0));
}
const normalizeAlias=value=>value.trim().toLowerCase().replace(/\s+/g,' ');
export function matchingPartIds(catalog, query) {
  const normalized=normalizeAlias(query);
  return new Set(catalog.filter(film=>(seriesParts[film.id]?.aliases||[]).some(alias=>normalizeAlias(alias)===normalized)).map(film=>film.id));
}
