/* Event Engagement Kit · Face Wall loader (list first, then images in parallel batches, cached in memory) */
(function () {
  'use strict';
  var imgs = {};
  window.Kit.loadWall = function (onUpdate) {
    return Kit.call('fwWall').then(function (list) {
      var need = list.filter(function (x) { return !imgs[x.id + '@' + x.v]; }).map(function (x) { return x.id; });
      var batches = [];
      for (var i = 0; i < need.length; i += 12) batches.push(need.slice(i, i + 12));
      onUpdate(list, imgs);
      return Promise.all(batches.map(function (b) {
        return Kit.call('fwImgs', b).then(function (m) {
          list.forEach(function (x) { if (m[x.id]) imgs[x.id + '@' + x.v] = m[x.id]; });
          onUpdate(list, imgs);
        }).catch(function () {});
      })).then(function () { return list; });
    });
  };
  window.Kit.wallImg = function (x, map) { return map[x.id + '@' + x.v] || ''; };
  // poll only while the tab is visible
  window.Kit.every = function (ms, fn) {
    var t = null;
    function tick() { if (!document.hidden) fn(); t = setTimeout(tick, ms); }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) fn(); });
    tick();
    return function () { clearTimeout(t); };
  };
})();
