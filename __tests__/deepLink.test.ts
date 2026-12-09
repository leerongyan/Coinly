import { parseCoinlyDeepLink } from '@/src/services/deepLink';

describe('deepLink parser', () => {
  test('parses production coinly://ai-capture URL with encoded text', () => {
    const url =
      'coinly://ai-capture?text=%E7%91%9E%E5%B9%B8%E5%92%96%E5%95%A128%E5%85%83&source=shortcut&autoSave=1';
    const res = parseCoinlyDeepLink(url);
    expect(res).toEqual({
      isAiCapture: true,
      text: '瑞幸咖啡28元',
      from: null,
      source: 'shortcut',
      autoSave: true,
    });
  });

  test('parses Expo Go dev URL with clipboard source', () => {
    const url = 'exp://192.168.1.5:8081/--/ai-capture?from=clipboard&source=shortcut';
    const res = parseCoinlyDeepLink(url);
    expect(res).toEqual({
      isAiCapture: true,
      text: null,
      from: 'clipboard',
      source: 'shortcut',
      autoSave: false,
    });
  });

  test('returns null for non ai-capture URLs', () => {
    expect(parseCoinlyDeepLink('coinly://settings')).toBeNull();
    expect(parseCoinlyDeepLink(null)).toBeNull();
  });
});
