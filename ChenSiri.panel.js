// ChenSiri 设置面板（自写，SAIR 风格 UI，无框架无外部资源）
// 借用 iOS 设置 > 千问 > 反馈与申诉 的地址返回本地面板，配置存持久化键 ChenSiriSettings。
(function () {
  var KEY = "ChenSiriSettings";
  var req = typeof $request !== "undefined" ? $request : {};
  var url = req.url || "";
  var PRESETS = [
    ["gemini", "Gemini", "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", "gemini-helium"],
    ["deepseek", "DeepSeek", "https://api.deepseek.com/v1/chat/completions", "deepseek-flash"],
    ["openai", "OpenAI", "https://api.openai.com/v1/chat/completions", "gpt-6-luna"],
    ["openrouter", "OpenRouter", "https://openrouter.ai/api/v1/chat/completions", "deepseek/deepseek-v4.1-flash-1214"],
    ["custom", "自定义 / 中转", "", ""]
  ];
  function read() { try { return JSON.parse($persistentStore.read(KEY) || "{}") || {}; } catch (e) { return {}; } }
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;"); }
  function done(status, type, body) {
    $done({ response: { status: status, headers: { "Content-Type": type, "Cache-Control": "no-store" }, body: body } });
  }
  function parseForm(body) {
    var out = {};
    String(body || "").split("&").forEach(function (pair) {
      var i = pair.indexOf("=");
      if (i > 0) { try { out[decodeURIComponent(pair.slice(0, i))] = decodeURIComponent(pair.slice(i + 1).replace(/\+/g, " ")); } catch (e) {} }
    });
    return out;
  }
  function chatUrl(endpoint) {
    var u = String(endpoint || "").trim().replace(/\/+$/, "");
    if (!u) return "";
    if (/\/chat\/completions$/i.test(u)) return u;
    return u + "/chat/completions";
  }

  // 测试连接：用表单当前值发一条最小对话请求
  if (url.indexOf("/chen-siri/test") > -1 && (req.method || "").toUpperCase() === "POST") {
    var f = parseForm(req.body);
    var target = chatUrl(f.endpoint);
    if (!target || !f.key || !f.model) return done(200, "application/json", JSON.stringify({ ok: false, msg: "endpoint / Key / 模型名都要填" }));
    $httpClient.post({
      url: target, timeout: 20,
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + f.key },
      body: JSON.stringify({ model: f.model, messages: [{ role: "user", content: "ping" }], max_tokens: 5 })
    }, function (err, resp, data) {
      if (err) return done(200, "application/json", JSON.stringify({ ok: false, msg: "网络错误：" + err }));
      var status = resp && resp.status;
      if (status >= 200 && status < 300) return done(200, "application/json", JSON.stringify({ ok: true, msg: "连接成功，模型可用" }));
      var detail = "";
      try { detail = (JSON.parse(data).error || {}).message || ""; } catch (e) {}
      done(200, "application/json", JSON.stringify({ ok: false, msg: "HTTP " + status + (detail ? "：" + detail : "") }));
    });
    return;
  }

  // 拉取模型列表：endpoint 推导 /models
  if (url.indexOf("/chen-siri/models") > -1 && (req.method || "").toUpperCase() === "POST") {
    var mf = parseForm(req.body);
    var base = String(mf.endpoint || "").trim().replace(/\/+$/, "").replace(/\/chat\/completions$/i, "");
    if (!base || !mf.key) return done(200, "application/json", JSON.stringify({ ok: false, msg: "先填 endpoint 和 Key" }));
    $httpClient.get({
      url: base + "/models", timeout: 20,
      headers: { Authorization: "Bearer " + mf.key }
    }, function (err, resp, data) {
      if (err) return done(200, "application/json", JSON.stringify({ ok: false, msg: "网络错误：" + err }));
      var status = resp && resp.status;
      if (status < 200 || status >= 300) {
        var detail = "";
        try { detail = (JSON.parse(data).error || {}).message || ""; } catch (e) {}
        return done(200, "application/json", JSON.stringify({ ok: false, msg: "HTTP " + status + (detail ? "：" + detail : "") }));
      }
      var ids = [];
      try {
        var j = JSON.parse(data);
        var arr = j.data || j.models || [];
        arr.forEach(function (m) {
          var id = typeof m === "string" ? m : (m.id || m.name || "");
          id = String(id).replace(/^models\//, "");
          if (id) ids.push(id);
        });
      } catch (e) {}
      ids.sort();
      done(200, "application/json", JSON.stringify({ ok: true, models: ids, msg: "共 " + ids.length + " 个模型，点选填入" }));
    });
    return;
  }

  if (url.indexOf("/chen-siri/save") > -1 && (req.method || "").toUpperCase() === "POST") {
    var s = parseForm(req.body);
    $persistentStore.write(JSON.stringify({
      provider: s.provider || "gemini", endpoint: (s.endpoint || "").trim(),
      key: (s.key || "").trim(), model: (s.model || "").trim(),
      system: (s.system || "").trim()
    }), KEY);
    return done(200, "text/html; charset=utf-8", page("已保存，对 Siri 说「问千问，你是什么模型」验证"));
  }

  function page(msg) {
    var s = read();
    var cur = s.provider || "gemini";
    var chips = PRESETS.map(function (p) {
      return '<button type="button" class="chip' + (cur === p[0] ? " on" : "") + '" data-p="' + p[0] + '" data-e="' + esc(p[2]) + '" data-m="' + esc(p[3]) + '">' + p[1] + "</button>";
    }).join("");
    var preset = PRESETS.filter(function (p) { return p[0] === cur; })[0] || PRESETS[0];
    return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>ChenSiri</title><style>' +
      "*{box-sizing:border-box}body{margin:0;font-family:-apple-system,BlinkMacSystemFont,sans-serif;background:linear-gradient(180deg,#eef4ff,#f2f2f7 220px);color:#1c1c1e}" +
      "@media(prefers-color-scheme:dark){body{background:linear-gradient(180deg,#0a1a33,#000 220px);color:#f2f2f7}.card{background:#1c1c1e!important}input,textarea{background:#2c2c2e!important;color:#f2f2f7!important;border-color:#3a3a3c!important}.chip{background:#2c2c2e!important;color:#f2f2f7!important}}" +
      ".wrap{max-width:560px;margin:auto;padding:36px 16px 40px}.logo{width:56px;height:56px;border-radius:16px;background:linear-gradient(135deg,#007aff,#5856d6);color:#fff;font-size:28px;font-weight:700;display:flex;align-items:center;justify-content:center;margin-bottom:14px;box-shadow:0 8px 20px rgba(0,122,255,.35)}h1{font-size:30px;margin:0 0 4px;letter-spacing:-.5px}.sub{color:#8e8e93;margin:0 0 22px;font-size:14px}" +
      ".card{background:#fff;border-radius:20px;padding:20px;margin-bottom:16px;box-shadow:0 4px 16px rgba(0,0,0,.06)}" +
      ".label{font-size:13px;color:#8e8e93;margin:14px 0 6px}.label:first-child{margin-top:0}" +
      "input,textarea{width:100%;padding:12px;border:1px solid #d1d1d6;border-radius:10px;font-size:16px;background:#fff}" +
      ".chips{display:flex;flex-wrap:wrap;gap:8px}.chip{border:0;padding:9px 14px;border-radius:999px;background:#e5e5ea;font-size:15px}" +
      ".chip.on{background:#007aff;color:#fff}.row{display:flex;gap:10px;margin-top:18px}" +
      ".btn{flex:1;border:0;border-radius:12px;padding:14px;font-size:17px;background:#e5e5ea;color:#1c1c1e}" +
      ".btn.primary{background:#007aff;color:#fff}.msg{border-radius:12px;padding:12px 14px;margin-bottom:16px;background:#e8f5e9;color:#1b5e20;font-size:15px}" +
      ".msg.err{background:#fdecea;color:#b71c1c}.hint{color:#8e8e93;font-size:13px;line-height:1.6}" +
      "</style></head><body><div class=\"wrap\"><div class=\"logo\">S</div><h1>Siri 大模型</h1><p class=\"sub\">国行 Siri 换成你自己的模型 · 配置只存在本机 · chen.box</p>" +
      (msg ? '<div class="msg">' + esc(msg) + "</div>" : "") +
      '<div id="tip"></div><form id="f" method="POST" action="/chen-siri/save">' +
      '<div class="card"><div class="label">服务商预设</div><div class="chips">' + chips + "</div>" +
      '<input type="hidden" name="provider" id="provider" value="' + esc(cur) + '">' +
      '<div class="label">接口地址 endpoint（OpenAI 兼容）</div>' +
      '<input name="endpoint" id="endpoint" value="' + esc(s.endpoint || preset[2]) + '" placeholder="https://.../v1/chat/completions" autocapitalize="off" autocorrect="off">' +
      '<div class="label">API Key</div>' +
      '<input name="key" id="key" type="password" value="' + esc(s.key) + '" placeholder="sk-..." autocapitalize="off" autocorrect="off">' +
      '<div class="label">模型名</div>' +
      '<input name="model" id="model" value="' + esc(s.model || preset[3]) + '" placeholder="gemini-helium" autocapitalize="off" autocorrect="off">' +
      '<div id="mlist" style="margin-top:10px"></div>' +
      '<div class="label">系统提示词（可选）</div>' +
      '<textarea name="system" rows="2" placeholder="你是 Siri，回答简洁口语化">' + esc(s.system) + "</textarea>" +
      '<div class="row"><button type="button" class="btn" id="models">拉取模型</button>' +
      '<button type="button" class="btn" id="test">测试连接</button>' +
      '<button type="submit" class="btn primary">保存</button></div></div></form>' +
      '<div class="card hint">用法：保存后对 Siri 说「问千问，你是什么模型」。<br>' +
      "注意：问题会同时发给千问和你配置的模型；Key 只存在本机小火箭里，不用时关掉模块。</div></div>" +
      "<script>" +
      "var chips=document.querySelectorAll('.chip');" +
      "chips.forEach(function(c){c.onclick=function(){chips.forEach(function(x){x.classList.remove('on')});c.classList.add('on');" +
      "document.getElementById('provider').value=c.dataset.p;" +
      "if(c.dataset.e)document.getElementById('endpoint').value=c.dataset.e;" +
      "if(c.dataset.m)document.getElementById('model').value=c.dataset.m;}});" +
      "document.getElementById('test').onclick=function(){var tip=document.getElementById('tip');" +
      "tip.innerHTML='<div class=\"msg\">测试中…</div>';" +
      "var body=new URLSearchParams(new FormData(document.getElementById('f'))).toString();" +
      "fetch('/chen-siri/test',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:body})" +
      ".then(function(r){return r.json()}).then(function(j){" +
      "tip.innerHTML='<div class=\"msg'+(j.ok?'':' err')+'\">'+j.msg+'</div>';})" +
      ".catch(function(e){tip.innerHTML='<div class=\"msg err\">测试失败：'+e+'</div>';});};" +
      "document.getElementById('models').onclick=function(){var tip=document.getElementById('tip');var ml=document.getElementById('mlist');" +
      "tip.innerHTML='<div class=\"msg\">拉取中…</div>';ml.innerHTML='';" +
      "var body=new URLSearchParams(new FormData(document.getElementById('f'))).toString();" +
      "fetch('/chen-siri/models',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:body})" +
      ".then(function(r){return r.json()}).then(function(j){" +
      "tip.innerHTML='<div class=\"msg'+(j.ok?'':' err')+'\">'+j.msg+'</div>';" +
      "if(j.ok&&j.models){ml.innerHTML='<div class=\"chips\">'+j.models.map(function(id){" +
      "return '<button type=\"button\" class=\"chip mchip\">'+id+'</button>';}).join('')+'</div>';" +
      "ml.querySelectorAll('.mchip').forEach(function(b){b.onclick=function(){" +
      "document.getElementById('model').value=b.textContent;" +
      "ml.querySelectorAll('.mchip').forEach(function(x){x.classList.remove('on')});b.classList.add('on');};});}})" +
      ".catch(function(e){tip.innerHTML='<div class=\"msg err\">拉取失败：'+e+'</div>';});};" +
      "</script></body></html>";
  }
  return done(200, "text/html; charset=utf-8", page(""));
})();
