/* Pure carousel calculations for TV remote navigation (ES5). */
(function (global) {
  "use strict";
  function bounds(scrollLeft, clientWidth, scrollWidth) {
    var max = Math.max(0, scrollWidth - clientWidth);
    var position = Math.max(0, Math.min(max, scrollLeft));
    return { max: max, position: position, hasLeft: position > 2, hasRight: position < max - 2 };
  }
  function nextIndex(index, direction, count) {
    var next = index + (direction === "right" ? 1 : -1);
    return next < 0 || next >= count ? -1 : next;
  }
  function destination(scrollLeft, clientWidth, scrollWidth, direction, step) {
    var max = Math.max(0, scrollWidth - clientWidth);
    return Math.max(0, Math.min(max, scrollLeft + direction * step));
  }
  function scrollForCard(scrollLeft, clientWidth, scrollWidth, cardLeft, cardWidth, gutter) {
    var current = scrollLeft;
    var right = cardLeft + cardWidth;
    var padding = typeof gutter === "number" ? gutter : 0;
    if (cardLeft < current) { current = cardLeft - padding; }
    else if (right > current + clientWidth) { current = right - clientWidth + padding; }
    return Math.max(0, Math.min(Math.max(0, scrollWidth - clientWidth), current));
  }
  function fullyVisibleIndex(rects, rowRect, direction) {
    var i;
    if (direction > 0) {
      for (i = 0; i < rects.length; i += 1) {
        if (rects[i].left >= rowRect.left - 1 && rects[i].right <= rowRect.right + 1) { return i; }
      }
    } else {
      for (i = rects.length - 1; i >= 0; i -= 1) {
        if (rects[i].left >= rowRect.left - 1 && rects[i].right <= rowRect.right + 1) { return i; }
      }
    }
    return -1;
  }
  global.DeltaflixCarousel = { bounds: bounds, nextIndex: nextIndex, destination: destination, scrollForCard: scrollForCard, fullyVisibleIndex: fullyVisibleIndex };
})(window);
