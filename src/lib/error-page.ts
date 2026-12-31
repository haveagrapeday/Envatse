export function renderErrorPage(): string {
  return `<!doctype html>
<html lang="th">
  <head>
    <meta charset="utf-8" />
    <title>โหลดหน้านี้ไม่สำเร็จ</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      body { font: 15px/1.5 system-ui, -apple-system, sans-serif; background: #fafafa; color: #111; display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 1.5rem; }
      .card { max-width: 28rem; width: 100%; text-align: center; padding: 2rem; }
      h1 { font-size: 1.25rem; margin: 0 0 0.5rem; }
      p { color: #4b5563; margin: 0 0 1.5rem; }
      .actions { display: flex; gap: 0.5rem; justify-content: center; flex-wrap: wrap; }
      a, button { padding: 0.5rem 1rem; border-radius: 0.375rem; font: inherit; cursor: pointer; text-decoration: none; border: 1px solid transparent; }
      .primary { background: #111; color: #fff; }
      .secondary { background: #fff; color: #111; border-color: #d1d5db; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>โหลดหน้านี้ไม่สำเร็จ</h1>
      <p>ระบบขัดข้อง ลองโหลดใหม่หรือกลับไปหน้าแรก</p>
      <div class="actions">
        <button class="primary" onclick="location.reload()">ลองอีกครั้ง</button>
        <a class="secondary" href="/">กลับหน้าแรก</a>
      </div>
    </div>
    <script>
      try {
        if (localStorage.getItem("birdy-recycle-lang") === "en") {
          document.documentElement.lang = "en";
          document.title = "This page didn't load";
          var text = ["This page didn't load", "Something went wrong on our end. You can try refreshing or head back home.", "Try again", "Go home"];
          document.querySelectorAll("h1, p, button, a").forEach(function (el, i) { el.textContent = text[i]; });
        }
      } catch (e) {}
    </script>
  </body>
</html>`;
}
