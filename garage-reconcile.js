// Three-way comparison used for each (collection, record_id).
// null denotes a missing record or a deletion tombstone.
(function (root) {
  function equal(left, right) {
    if (left === right) return true;
    if (!left || !right || typeof left !== 'object' || typeof right !== 'object') return false;
    if (Array.isArray(left) !== Array.isArray(right)) return false;
    var keys = Object.keys(left);
    if (keys.length !== Object.keys(right).length) return false;
    return keys.every(function (key) {
      return Object.prototype.hasOwnProperty.call(right, key) && equal(left[key], right[key]);
    });
  }

  function reconcile(base, local, remote) {
    var cloud = remote && !remote.deleted ? remote.payload : null;
    var revision = remote ? remote.revision : 0;
    if (equal(local, cloud)) return { action: 'acknowledge', revision: revision };
    if (equal(local, base)) return { action: 'receive', revision: revision, value: cloud };
    if (equal(cloud, base)) return { action: 'send', expectedRevision: revision, value: local };
    return { action: 'conflict', revision: revision, local: local, cloud: cloud, base: base };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = reconcile;
  else root.garageReconcile = reconcile;
})(this);
