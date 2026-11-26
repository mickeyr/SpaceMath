// A browser may break a line after a hyphen, so a narrow screen can split "TRAPPIST-1e" or "grown-ups" in two, and a
// young reader takes the halves for two words. Each run of non-space characters holding a hyphen is marked whole.
export function wholeWordParts(text) {
  return text
    .split(/(\S*-\S*)/)
    .filter((part) => part !== '')
    .map((part) => ({ text: part, whole: part.includes('-') }));
}
