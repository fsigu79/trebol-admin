import { youtubePoster, youtubeVideoId } from './farm-page';

describe('youtubeVideoId', () => {
  it('reads the id of every kind of YouTube video link', () => {
    expect(youtubeVideoId('https://www.youtube.com/watch?v=AHplyuSiSzg&pp=ygUMdHJlYm9sIHJvc2Vz')).toBe('AHplyuSiSzg');
    expect(youtubeVideoId(' https://youtu.be/jo05aeYsjc0?si=x ')).toBe('jo05aeYsjc0');
    expect(youtubeVideoId('https://m.youtube.com/shorts/1l_ZQEn8gmg')).toBe('1l_ZQEn8gmg');
    expect(youtubeVideoId('https://www.youtube-nocookie.com/embed/1l_ZQEn8gmg')).toBe('1l_ZQEn8gmg');
    expect(youtubeVideoId('https://www.youtube.com/live/1l_ZQEn8gmg')).toBe('1l_ZQEn8gmg');
  });

  it("returns null for links that aren't a YouTube video", () => {
    expect(youtubeVideoId('https://www.youtube.com/@trebolroses')).toBeNull();
    expect(youtubeVideoId('https://www.youtube.com/results?search_query=Trebol')).toBeNull();
    expect(youtubeVideoId('https://vimeo.com/123456')).toBeNull();
    expect(youtubeVideoId('https://evil.com/watch?v=AHplyuSiSzg')).toBeNull();
    expect(youtubeVideoId('https://youtu.be/short')).toBeNull();
    expect(youtubeVideoId('not a link')).toBeNull();
  });

  it('builds the preview image URL', () => {
    expect(youtubePoster('AHplyuSiSzg')).toBe('https://i.ytimg.com/vi/AHplyuSiSzg/hqdefault.jpg');
  });
});
