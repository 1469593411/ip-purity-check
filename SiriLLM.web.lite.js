// SiriLLM 轻量面板：替代原版 197KB 的 SiriLLM.web.js，只做一件事——
// 显示极简表单，把 Provider/Key/Model 存进原版同款持久化键 SiriLLMSettings，
// 请求脚本（原版 SiriLLM.request.js）读的正是这个键，格式完全兼容。
// 无外部资源、无框架，体积约 3KB，老版 Shadowrocket WebView 也能秒开。
(function () {
  var KEY = "SiriLLMSettings";
  var req = $request || {};
  var url = req.url || "";
  function read() {
    try { return JSON.parse($persistentStore.read(KEY) || "{}") || {}; } catch (e) { return {}; }
  }
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;"); }
  function done(status, body) {
    $done({ response: { status: status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }, body: body } });
  }
  function page(msg) {
    var s = read();
    var providers = [["gemini", "Gemini"], ["grok", "Grok"], ["claude", "Claude"], ["openai", "ChatGPT"], ["deepseek", "DeepSeek"], ["relay", "中转(OpenAI兼容)"]];
    var opts = providers.map(function (p) {
      return '<option value="' + p[0] + '"' + (s.Provider === p[0] ? " selected" : "") + ">" + p[1] + "</option>";
    }).join("");
    return '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<body style="font-family:-apple-system;padding:20px;max-width:520px;margin:auto">' +
      "<h2>Siri 大模型（轻量面板）</h2>" + (msg ? '<p style="color:green">' + esc(msg) + "</p>" : "") +
      '<form method="POST" action="/siri-llm/save">' +
      '<p>服务商<br><select name="Provider" style="width:100%;padding:10px">' + opts + "</select></p>" +
      '<p>Gemini Key<br><input name="GeminiKey" type="password" value="' + esc(s.GeminiKey) + '" style="width:100%;padding:10px" placeholder="AIza..."></p>' +
      '<p>Gemini 模型<br><input name="GeminiModel" value="' + esc(s.GeminiModel || "gemini-3.5-flash-lite") + '" style="width:100%;padding:10px"></p>' +
      '<p>中转地址 RelayURL（用中转才填）<br><input name="RelayURL" value="' + esc(s.RelayURL) + '" style="width:100%;padding:10px" placeholder="https://.../v1"></p>' +
      '<p>中转 Key<br><input name="RelayKey" type="password" value="' + esc(s.RelayKey) + '" style="width:100%;padding:10px"></p>' +
      '<p>中转模型<br><input name="RelayModel" value="' + esc(s.RelayModel) + '" style="width:100%;padding:10px"></p>' +
      '<p><button style="width:100%;padding:14px;font-size:17px">保存</button></p></form>' +
      "<p>保存后对 Siri 说「问千问，你是什么模型」验证。</p></body>";
  }
  if (url.indexOf("/siri-llm/save") > -1 && (req.method || "").toUpperCase() === "POST") {
    var s = read();
    String(req.body || "").split("&").forEach(function (pair) {
      var i = pair.indexOf("=");
      if (i > 0) s[decodeURIComponent(pair.slice(0, i))] = decodeURIComponent(pair.slice(i + 1).replace(/\+/g, " "));
    });
    $persistentStore.write(JSON.stringify(s), KEY);
    return done(200, page("已保存"));
  }
  return done(200, page(""));
})();
