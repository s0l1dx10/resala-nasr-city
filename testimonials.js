(function () {
  var section = document.querySelector('.hp-testi-sec');
  if (!section) return;

  var marquee = section.querySelector('.hp-testi-marquee');
  var reel = section.querySelector('.hp-testi-reel');
  var tracks = section.querySelectorAll('.hp-testi-track');
  var track = tracks[0];
  if (!marquee || !reel || !track) return;

  var SPEED = 28;
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hovering = false;
  var focusing = false;
  var dragging = false;
  var dragPointerId = null;
  var lastX = 0;
  var offset = 0;
  var pendingJump = 0;
  var trackWidth = 0;
  var lastTime = 0;
  var pauseUntil = 0;
  var activeIndex = -1;

  var btnPrev = section.querySelector('[data-testi-dir="prev"]');
  var btnNext = section.querySelector('[data-testi-dir="next"]');

  function getCards(t) {
    return t.querySelectorAll('.hp-testi');
  }

  function measure() {
    var w = track.getBoundingClientRect().width;
    if (w > 0) {
      trackWidth = w;
      offset = wrap(offset);
    }
  }

  function wrap(x) {
    if (!trackWidth) return 0;
    x = x % trackWidth;
    if (x > 0) x -= trackWidth;
    return x;
  }

  function apply() {
    reel.style.transform = 'translate3d(' + offset.toFixed(2) + 'px, 0, 0)';
  }

  function setActiveCard(idx) {
    activeIndex = idx;
    tracks.forEach(function (t) {
      var list = getCards(t);
      list.forEach(function (card, i) {
        card.classList.toggle('is-active-snap', idx === i);
      });
    });
  }

  function snapOffsetForIndex(idx) {
    var cards = getCards(track);
    if (!cards.length || !trackWidth) return offset;
    var card = cards[idx];
    var cardRect = card.getBoundingClientRect();
    var trackRect = track.getBoundingClientRect();
    var marqWidth = marquee.getBoundingClientRect().width;
    var cardCenterInTrack = (cardRect.left - trackRect.left) + cardRect.width / 2;
    return wrap(marqWidth / 2 - cardCenterInTrack);
  }

  function circularDelta(from, to) {
    if (!trackWidth) return 0;
    var d = (to - from) % trackWidth;
    if (d > trackWidth / 2) d -= trackWidth;
    if (d < -trackWidth / 2) d += trackWidth;
    return d;
  }

  function jumpToAdjacentCard(sign) {
    measure();
    var cards = getCards(track);
    var count = cards.length;
    if (!count || !trackWidth) return;

    var baseOffset = wrap(offset + pendingJump);
    var bestIdx = -1;
    var bestDelta = sign < 0 ? -Infinity : Infinity;
    var threshold = 6;

    for (var i = 0; i < count; i++) {
      var target = snapOffsetForIndex(i);
      var d = circularDelta(baseOffset, target);
      if (sign < 0) {
        if (d < -threshold && d > bestDelta) {
          bestDelta = d;
          bestIdx = i;
        }
      } else {
        if (d > threshold && d < bestDelta) {
          bestDelta = d;
          bestIdx = i;
        }
      }
    }

    if (bestIdx === -1) {
      bestIdx = 0;
      bestDelta = circularDelta(baseOffset, snapOffsetForIndex(0));
    }

    pendingJump = circularDelta(offset, snapOffsetForIndex(bestIdx));
    pauseUntil = performance.now() + 3000;
    setActiveCard(bestIdx);
  }

  if (btnPrev) {
    btnPrev.addEventListener('click', function () {
      jumpToAdjacentCard(-1);
    });
  }
  if (btnNext) {
    btnNext.addEventListener('click', function () {
      jumpToAdjacentCard(1);
    });
  }

  marquee.addEventListener('mouseenter', function () { hovering = true; });
  marquee.addEventListener('mouseleave', function () { hovering = false; });
  marquee.addEventListener('focusin', function () { focusing = true; });
  marquee.addEventListener('focusout', function (e) {
    if (!marquee.contains(e.relatedTarget)) focusing = false;
  });

  marquee.addEventListener('pointerdown', function (e) {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    dragging = true;
    dragPointerId = e.pointerId;
    lastX = e.clientX;
    pendingJump = 0;
    if (activeIndex !== -1) setActiveCard(-1);
    marquee.classList.add('is-dragging');
    if (marquee.setPointerCapture) {
      try { marquee.setPointerCapture(e.pointerId); } catch (_) {}
    }
  });

  marquee.addEventListener('pointermove', function (e) {
    if (!dragging || e.pointerId !== dragPointerId) return;
    var dx = e.clientX - lastX;
    lastX = e.clientX;
    offset = wrap(offset + dx);
    apply();
  });

  function endDrag(e) {
    if (!dragging) return;
    if (e && dragPointerId !== null && e.pointerId !== undefined && e.pointerId !== dragPointerId) return;
    dragging = false;
    dragPointerId = null;
    marquee.classList.remove('is-dragging');
  }

  marquee.addEventListener('pointerup', endDrag);
  marquee.addEventListener('pointercancel', endDrag);
  marquee.addEventListener('dragstart', function (e) { e.preventDefault(); });

  marquee.addEventListener('wheel', function (e) {
    var horiz = Math.abs(e.deltaX) > Math.abs(e.deltaY);
    if (!horiz && !e.shiftKey) return;
    e.preventDefault();
    var delta = horiz ? e.deltaX : e.deltaY;
    pendingJump = 0;
    if (activeIndex !== -1) setActiveCard(-1);
    offset = wrap(offset - delta);
    pauseUntil = performance.now() + 900;
    apply();
  }, { passive: false });

  marquee.classList.add('is-js');
  measure();
  apply();

  window.addEventListener('resize', function () {
    measure();
    apply();
  }, { passive: true });
  if (window.ResizeObserver) {
    new ResizeObserver(function () {
      measure();
      apply();
    }).observe(track);
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      measure();
      apply();
    });
  }

  function tick(now) {
    if (!lastTime) lastTime = now;
    var dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    if (!trackWidth) measure();

    if (Math.abs(pendingJump) > 0.5 && !dragging) {
      var step = pendingJump * Math.min(1, dt * 10);
      pendingJump -= step;
      offset = wrap(offset + step);
      apply();
    } else if (!dragging) {
      if (pendingJump !== 0) {
        offset = wrap(offset + pendingJump);
        pendingJump = 0;
        apply();
      }
      if (!reduced && !hovering && !focusing && now > pauseUntil) {
        if (activeIndex !== -1) setActiveCard(-1);
        offset = wrap(offset - SPEED * dt);
        apply();
      }
    }

    window.requestAnimationFrame(tick);
  }

  window.requestAnimationFrame(tick);
})();
