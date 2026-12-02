// Keep the offline start page usable with stock Android 8/9 WebView.
(function () {
  "use strict";
  if (window.DanduriNative) document.documentElement.dataset.nativeInsets = "true";
  if (!Object.hasOwn)
    Object.hasOwn = function (o, key) {
      return Object.prototype.hasOwnProperty.call(o, key);
    };
  if (!Object.fromEntries)
    Object.fromEntries = function (items) {
      var result = {};
      Array.from(items).forEach(function (pair) {
        Object.defineProperty(result, pair[0], {
          value: pair[1],
          enumerable: true,
          configurable: true,
          writable: true,
        });
      });
      return result;
    };
  if (!Array.prototype.at)
    Object.defineProperty(Array.prototype, "at", {
      value: function (i) {
        var index = Math.trunc(Number(i) || 0);
        return this[index < 0 ? this.length + index : index];
      },
      configurable: true,
      writable: true,
    });
  if (!Array.prototype.flatMap)
    Object.defineProperty(Array.prototype, "flatMap", {
      value: function (map, receiver) {
        return [].concat.apply([], this.map(map, receiver));
      },
      configurable: true,
      writable: true,
    });
  if (!window.queueMicrotask)
    window.queueMicrotask = function (task) {
      Promise.resolve().then(task);
    };
  if (!Promise.allSettled)
    Promise.allSettled = function (tasks) {
      return Promise.all(
        Array.from(tasks).map(function (task) {
          return Promise.resolve(task).then(
            function (value) {
              return { status: "fulfilled", value: value };
            },
            function (reason) {
              return { status: "rejected", reason: reason };
            },
          );
        }),
      );
    };
  if (window.crypto && !crypto.randomUUID && crypto.getRandomValues)
    crypto.randomUUID = function () {
      var values = crypto.getRandomValues(new Uint8Array(16));
      values[6] = (values[6] & 15) | 64;
      values[8] = (values[8] & 63) | 128;
      return Array.from(values)
        .map(function (v, i) {
          return (
            ([4, 6, 8, 10].indexOf(i) >= 0 ? "-" : "") +
            ("0" + v.toString(16)).slice(-2)
          );
        })
        .join("");
    };
  function startupMessage(message) {
    if (document.documentElement.getAttribute("data-danduri-ready")) return;
    var field =
      document.getElementById("duo") || document.getElementById("page");
    if (!field) return;
    var note = document.getElementById("startup-status");
    if (!note) {
      note = document.createElement("p");
      note.id = "startup-status";
      note.className = "helperbox";
      note.setAttribute("role", "status");
      field.appendChild(note);
    }
    note.textContent = message;
  }
  var failed = false;
  window.addEventListener(
    "error",
    function (event) {
      var name = event.filename || (event.target && event.target.src) || "";
      if (!/(?:^|\/)(pocket|us)\.js(?:[?#]|$)/.test(name)) return;
      failed = true;
      startupMessage(
        "앱 화면을 열지 못했어요. 연결을 확인하고 다시 열어 주세요. 구형 Android에서는 시스템 WebView를 업데이트할 수 있어요.",
      );
    },
    true,
  );
  window.setTimeout(function () {
    if (!failed)
      startupMessage("첫 화면을 준비하고 있어요. 잠시만 기다려 주세요.");
  }, 8000);
})();
