/* Small entry check only: no game assets, storage changes, or network tracking. */
(function (root) {
  'use strict';
  function isPhone(device) {
    const ua = device.userAgent || '';
    const short = Math.min(device.width || 0, device.height || 0);
    const long = Math.max(device.width || 0, device.height || 0);
    const smallTouch = device.touchPoints > 0 && short > 0 && short <= 600 && long <= 1000;
    if (/iPad/i.test(ua)) return false;
    if (/iPhone|iPod|Windows Phone|IEMobile|BlackBerry|BB10|Opera Mini/i.test(ua)) return true;
    // iPads commonly use a Mac user agent; use physical screen size, never viewport width.
    if (/Mac/i.test(device.platform || '') && device.touchPoints > 1) return smallTouch;
    if (device.mobile === true) return true;
    if (/Android/i.test(ua)) return /Mobile/i.test(ua) || smallTouch;
    if (/Windows NT|Macintosh|X11|CrOS/i.test(ua)) return false;
    return !!(device.coarse && smallTouch);
  }
  function readDevice() {
    return {userAgent:navigator.userAgent, platform:navigator.platform,
      touchPoints:navigator.maxTouchPoints || 0, mobile:navigator.userAgentData?.mobile,
      width:screen.width, height:screen.height,
      coarse:typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches};
  }
  function destination(href, game) {
    const source = new URL(href);
    const target = new URL(game ? 'play.html' : './', source);
    target.search = source.search; target.hash = source.hash;
    return target.href;
  }
  function showInstructions() {
    const panel = document.getElementById('device-message');
    if (!panel) return;
    panel.hidden = false;
    const url = destination(location.href, false);
    const field = document.getElementById('puzzle-link'); field.value = url;
    const status = document.getElementById('share-status');
    const selectLink = () => {field.focus(); field.select(); field.setSelectionRange(0, field.value.length);};
    field.addEventListener('click', selectLink);
    document.getElementById('copy-link').addEventListener('click', async () => {
      try {
        if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(url); status.textContent = 'Link copied. Send it to your iPad or computer.';
      } catch {selectLink(); status.textContent = 'The link is selected. Press and hold it, then choose Copy.';}
    });
    const share = document.getElementById('share-link');
    share.hidden = typeof navigator.share !== 'function';
    share.addEventListener('click', async () => {
      try {await navigator.share({title:document.title, url});}
      catch (error) {if (error.name !== 'AbortError') status.textContent = 'Use Copy Link, or open Safari’s Share menu to send this page.';}
    });
  }
  function boot(entry) {
    const phone = isPhone(readDevice());
    if (entry === 'game') {
      if (phone) location.replace(destination(location.href, false));
    } else if (!phone) location.replace(destination(location.href, true));
    else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', showInstructions, {once:true});
    else showInstructions();
  }
  root.PuzzleDeviceGate = Object.freeze({isPhone, destination, boot});
  const entry = typeof document !== 'undefined' && document.currentScript?.dataset.entry;
  if (entry) boot(entry);
})(globalThis);
