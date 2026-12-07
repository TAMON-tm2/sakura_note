// バーコード（JAN/EAN）から商品情報を調べる（無料・登録不要の Open Food Facts を使用）
export async function lookupBarcode(code) {
  const fields = 'product_name,product_name_ja,brands,quantity,categories,image_front_small_url';
  for (const host of ['world.openfoodfacts.org', 'world.openbeautyfacts.org']) {
    try {
      const r = await fetch(`https://${host}/api/v2/product/${code}.json?fields=${fields}`, {
        headers: { 'User-Agent': 'sakura_note/1.0' },
      });
      const j = await r.json();
      if (j && j.status === 1 && j.product) {
        const p = j.product;
        const name = p.product_name_ja || p.product_name || '';
        if (!name && !p.brands) continue;
        return {
          name,
          brand: p.brands || '',
          quantity: p.quantity || '',
          category: (p.categories || '').split(',').slice(-1)[0].trim(),
          image: p.image_front_small_url || '',
          source: host,
        };
      }
    } catch (e) {
      // 通信できないときは次へ
    }
  }
  return null; // 見つからない（日本の商品は未登録のことも多い）
}

// 見つからないとき用：JANコードでWeb検索するURL
export const searchUrl = (code) => `https://www.google.com/search?q=${code}`;
