const OLD_HOST = "nexacraft.pages.dev";

export function onRequest({ request, next }) {
  if (new URL(request.url).hostname !== OLD_HOST) return next();

  return new Response(`<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>GRAND HUNTの公開先が移動しました</title>
</head>
<body>
  <main>
    <h1>GRAND HUNTの公開先が移動しました</h1>
    <p><a href="https://grandhunt.pages.dev/">新しいURLでゲームを開く</a></p>
  </main>
</body>
</html>`, {
    status: 410,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
