/* ============================================================
   交齐 JiaoQi 官网脚本 —— 深色模式切换、滚动动效、交互式演示
   说明：演示区所有文件均为虚构数据，不读取、不上传访客的任何真实文件。
   ============================================================ */
(function () {
  "use strict";

  /* ---------------- 截图/自动化模式（?static=1 关闭动画，便于无头浏览器验证） ---------------- */
  if (window.location.search.indexOf("static=1") !== -1) {
    document.documentElement.classList.add("no-anim");
  }

  /* ---------------- 布局诊断（?debug=1，仅排查用） ---------------- */
  if (window.location.search.indexOf("debug=1") !== -1) {
    window.addEventListener("load", function () {
      setTimeout(function () {
        var panel = document.createElement("pre");
        panel.style.cssText = "position:fixed;top:0;left:0;z-index:999;background:#fff;color:#000;font:11px/1.5 monospace;padding:6px;max-width:96vw;max-height:60vh;overflow:auto;border:2px solid red";
        var lines = ["scrollW=" + document.documentElement.scrollWidth + " innerW=" + window.innerWidth + " clientW=" + document.documentElement.clientWidth];
        var all = document.querySelectorAll("*");
        for (var i = 0; i < all.length; i++) {
          var r = all[i].getBoundingClientRect();
          if (r.right > window.innerWidth + 1 || r.left < -1) {
            lines.push(all[i].tagName + "." + String(all[i].className).slice(0, 40) + " L" + Math.round(r.left) + " R" + Math.round(r.right) + " W" + Math.round(r.width));
          }
        }
        panel.textContent = lines.join("\n");
        document.body.appendChild(panel);
      }, 600);
    });
  }

  /* ---------------- 深色模式 ---------------- */
  var root = document.documentElement;
  var toggle = document.getElementById("themeToggle");

  function applyTheme(mode) {
    if (mode === "dark") { root.setAttribute("data-theme", "dark"); }
    else { root.removeAttribute("data-theme"); }
    try { localStorage.setItem("jiaoqi-theme", mode); } catch (e) { /* 本地存储不可用时忽略 */ }
  }

  (function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem("jiaoqi-theme"); } catch (e) { saved = null; }
    if (saved === "dark" || saved === "light") { applyTheme(saved); return; }
    if (window.location.search.indexOf("dark=1") !== -1) { applyTheme("dark"); return; }
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      applyTheme("dark");
    }
  })();

  if (toggle) {
    toggle.addEventListener("click", function () {
      applyTheme(root.getAttribute("data-theme") === "dark" ? "light" : "dark");
    });
  }

  /* ---------------- 滚动淡入 ---------------- */
  var revealEls = Array.prototype.slice.call(document.querySelectorAll(".reveal"));
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add("is-in");
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.12 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("is-in"); });
  }

  /* ---------------- 小提示浮层 ---------------- */
  var toastEl = document.getElementById("demoToast");
  var toastTimer = null;
  function toast(msg) {
    if (!toastEl) { return; }
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    if (toastTimer) { clearTimeout(toastTimer); }
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 2600);
  }

  /* ============================================================
     交互式演示：完全虚构的文件数据
     ============================================================ */
  var VIRTUAL_NAMES = {
    report: ["实验报告.docx", "附件.pdf（文件夹A）", "附件.pdf（文件夹B）"],
    slides: ["演示文稿.pptx", "答辩备用.pptx"],
    code: ["源代码.zip"],
    extra: ["数据.xlsx"],
    conflict: ["附件.pdf（文件夹A）", "附件.pdf（文件夹B）"]
  };

  var VIRTUAL_META = {
    "实验报告.docx": { size: "64.5 KB", from: "作业材料", kind: "report" },
    "附件.pdf（文件夹A）": { size: "8.2 KB", from: "文件夹A", kind: "report", file: "附件.pdf" },
    "附件.pdf（文件夹B）": { size: "19.6 KB", from: "文件夹B", kind: "report", file: "附件.pdf" },
    "演示文稿.pptx": { size: "1.1 MB", from: "作业材料", kind: "slides" },
    "答辩备用.pptx": { size: "3.4 MB", from: "作业材料", kind: "slides" },
    "源代码.zip": { size: "512 KB", from: "作业材料", kind: "code" },
    "数据.xlsx": { size: "24 KB", from: "作业材料", kind: "extra" }
  };

  var SLOT_NAMES = { report: "实验报告", slides: "演示文稿", code: "源代码", extra: "其他文件" };

  // 虚构文件的唯一 id
  var uid = 0;
  var files = [];            // [{id, display, realName, from, size, kind, conflict}]
  var required = { report: true, slides: true, code: false };

  var dwList = document.getElementById("dwList");
  var dwEmpty = document.getElementById("dwEmpty");
  var dwCount = document.getElementById("dwCount");
  var dwGather = document.getElementById("dwGather");
  var dwBar = document.getElementById("dwBar");
  var dwStatus = document.getElementById("dwStatus");
  var dwTotal = document.getElementById("dwTotal");
  var dwDrop = document.getElementById("dwDrop");

  function findByName(realName, from) {
    for (var i = 0; i < files.length; i++) {
      if (files[i].realName === realName && files[i].from === from) { return files[i]; }
    }
    return null;
  }

  /** 添加一个虚构文件；返回是否真的新增（同路径忽略） */
  function addVirtual(kind) {
    var candidates = VIRTUAL_NAMES[kind] || [];
    if (candidates.length === 0) { return false; }
    // 依次取未被添加过的候选；全都被用过则循环第一个并提示重复
    var chosen = null, dup = false;
    for (var i = 0; i < candidates.length; i++) {
      var name = candidates[i];
      var meta = VIRTUAL_META[name];
      if (!findByName(meta.file || name, meta.from)) { chosen = name; break; }
    }
    if (chosen === null) {
      chosen = candidates[0];
      dup = true;
    }
    var meta2 = VIRTUAL_META[chosen];
    var realName = meta2.file || chosen;
    if (dup) {
      toast("演示：同一份「" + realName + "」已在清单里，重复路径会被忽略。");
      return false;
    }
    files.push({
      id: ++uid,
      display: chosen,
      realName: realName,
      from: meta2.from,
      size: meta2.size,
      kind: meta2.kind,
      conflict: false
    });
    return true;
  }

  function removeVirtual(id) {
    files = files.filter(function (f) { return f.id !== id; });
    render();
  }

  function markConflicts() {
    // 不同文件夹同名文件 → 冲突标记（绝不自动挑版本）
    for (var i = 0; i < files.length; i++) { files[i].conflict = false; }
    for (var a = 0; a < files.length; a++) {
      for (var b = a + 1; b < files.length; b++) {
        if (files[a].realName === files[b].realName &&
            files[a].from !== files[b].from) {
          files[a].conflict = true;
          files[b].conflict = true;
        }
      }
    }
  }

  function kindLabel(kind) {
    return SLOT_NAMES[kind] || "其他文件";
  }

  function iconClass(kind) {
    if (kind === "report") { return "ficon ficon-doc"; }
    if (kind === "slides") { return "ficon ficon-slides"; }
    if (kind === "code") { return "ficon ficon-code"; }
    return "ficon ficon-generic";
  }

  function render() {
    markConflicts();

    // 文件行
    dwList.innerHTML = "";
    files.forEach(function (f) {
      var row = document.createElement("div");
      row.className = "dw-row" + (f.conflict ? " is-conflict" : "");

      var ic = document.createElement("span");
      ic.className = iconClass(f.kind);
      row.appendChild(ic);

      var text = document.createElement("div");
      text.className = "dw-row-text";
      var nameLine = document.createElement("div");
      nameLine.className = "dw-row-name";
      nameLine.textContent = f.realName;
      if (f.conflict) {
        var badge = document.createElement("span");
        badge.className = "dw-row-badge";
        badge.textContent = "同名冲突";
        badge.style.marginLeft = "6px";
        nameLine.appendChild(badge);
      }
      var metaLine = document.createElement("div");
      metaLine.className = "dw-row-meta";
      metaLine.textContent = f.size + " · " + f.from + " · " + kindLabel(f.kind);
      text.appendChild(nameLine);
      text.appendChild(metaLine);
      row.appendChild(text);

      var del = document.createElement("button");
      del.type = "button";
      del.className = "dw-row-remove";
      del.title = "移除（演示）";
      del.setAttribute("aria-label", "移除 " + f.realName);
      del.textContent = "✕";
      del.addEventListener("click", function () { removeVirtual(f.id); });
      row.appendChild(del);

      dwList.appendChild(row);
    });
    dwCount.textContent = String(files.length);
    dwEmpty.style.display = files.length === 0 ? "block" : "none";

    // 进度与状态
    var reqKeys = Object.keys(required).filter(function (k) { return required[k]; });
    var have = 0;
    files.forEach(function (f) { if (required[f.kind] === true) { have = 1; } });
    var present = 0;
    reqKeys.forEach(function (k) {
      var ok = files.some(function (f) { return f.kind === k; });
      if (ok) { present++; }
    });

    if (reqKeys.length === 0) {
      dwGather.textContent = "未选择必交材料（全部文件均会打包）";
      dwBar.style.width = files.length > 0 ? "100%" : "0%";
      dwBar.classList.add("full");
    } else {
      dwGather.textContent = "已集齐 " + present + "/" + reqKeys.length;
      dwBar.style.width = (present / reqKeys.length * 100) + "%";
      dwBar.classList.toggle("full", present === reqKeys.length);
    }

    // 状态条：错误 > 警告 > 齐全
    var missing = reqKeys.filter(function (k) {
      return !files.some(function (f) { return f.kind === k; });
    });
    var conflicts = files.filter(function (f) { return f.conflict; });
    var multi = {};
    files.forEach(function (f) {
      if (Object.keys(required).some(function(k){return required[k];}) && f.kind !== "extra") {
        multi[f.kind] = (multi[f.kind] || 0) + 1;
      }
    });
    var multiNames = Object.keys(multi).filter(function (k) { return multi[k] > 1; })
      .map(function (k) { return kindLabel(k); });

    dwStatus.hidden = false;
    if (files.length === 0) {
      dwStatus.hidden = true;
    } else if (missing.length > 0) {
      dwStatus.className = "dw-status is-error";
      dwStatus.innerHTML = "<span class='dot'>⚠</span><span>缺少必交材料：" +
        missing.map(function (k) { return SLOT_NAMES[k]; }).join("、") +
        " —— 软件中此时「导出 ZIP」会禁用</span>";
    } else if (conflicts.length > 0) {
      dwStatus.className = "dw-status is-warn";
      dwStatus.innerHTML = "<span class='dot'>⚠</span><span>同名文件冲突：「" +
        conflicts[0].realName + "」来自不同文件夹，请确认需要哪一份（软件不会自动帮你挑）。</span>";
    } else if (multiNames.length > 0) {
      dwStatus.className = "dw-status is-warn";
      dwStatus.innerHTML = "<span class='dot'>⚠</span><span>" +
        multiNames.join("、") + "类别存在多份文件（每类最多一份，可在软件中手动调整分类）。</span>";
    } else {
      dwStatus.className = "dw-status is-ok";
      dwStatus.innerHTML = "<span class='dot'>✔</span><span>材料齐全，可以打包 ✔</span>";
    }

    // 底部合计（虚构大小字符串求和演示）
    dwTotal.textContent = "共 " + files.length + " 个文件（虚构数据）";
    var exportBtn = document.getElementById("dwExport");
    exportBtn.disabled = !files.length || !!missing.length || !!conflicts.length || !!multiNames.length;
  }

  // 添加按钮/拖拽源
  Array.prototype.forEach.call(document.querySelectorAll("[data-add]"), function (el) {
    var kind = el.getAttribute("data-add");
    el.addEventListener("click", function () {
      if (addVirtual(kind)) { render(); }
    });
    el.addEventListener("dragstart", function (ev) {
      ev.dataTransfer.setData("text/jiaoqi-demo", kind);
      ev.dataTransfer.effectAllowed = "copy";
      try { ev.dataTransfer.setData("text/plain", kind); } catch (e) { /* 忽略 */ }
    });
  });

  // 拖放区
  ["dragenter", "dragover"].forEach(function (evName) {
    dwDrop.addEventListener(evName, function (ev) {
      ev.preventDefault();
      dwDrop.classList.add("is-over");
    });
  });
  ["dragleave", "drop"].forEach(function (evName) {
    dwDrop.addEventListener(evName, function (ev) {
      ev.preventDefault();
      dwDrop.classList.remove("is-over");
      if (evName === "drop") {
        var kind = "";
        try { kind = ev.dataTransfer.getData("text/jiaoqi-demo") || ev.dataTransfer.getData("text/plain"); }
        catch (e) { kind = ""; }
        if (kind && Object.prototype.hasOwnProperty.call(VIRTUAL_NAMES,kind)) {
          if (addVirtual(kind)) { render(); }
        }
      }
    });
  });
  // 防止把真实文件拖进页面时浏览器直接打开
  window.addEventListener("dragover", function (e) { e.preventDefault(); });
  window.addEventListener("drop", function (e) { e.preventDefault(); });

  // 材料勾选
  Array.prototype.forEach.call(document.querySelectorAll(".dw-slot"), function (el) {
    el.addEventListener("click", function () {
      var key = el.getAttribute("data-slot");
      required[key] = !required[key];
      el.classList.toggle("is-on", required[key]);
      el.textContent = (required[key] ? "✓ " : "") + SLOT_NAMES[key];
      render();
    });
  });

  // 清空 / 导出
  document.getElementById("dwClear").addEventListener("click", function () {
    files = [];
    render();
  });
  document.getElementById("dwExport").addEventListener("click", function () {
    toast("网页演示到此为止 —— 实际打包请在 Windows 应用中完成，本页不会生成任何文件。");
  });

  // 首次渲染
  render();
})();
