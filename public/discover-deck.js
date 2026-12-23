/* 13 Dec 2026: the owner's approved "Discover" deck on the home page (dimau-deck.js, copied unchanged).
   Real photos (1200x900, so the card shape is the photo shape and nothing is cropped).
   Each card opens a family of charts further down this page. */
(function () {
  function start() {
    var el = document.querySelector('.discover .dd');
    if (!el || !window.DimauDeck || el.dataset.ddMounted) return;
    el.dataset.ddMounted = '1';
    window.DimauDeck.mount(el, [
      { title: 'Insight', sub: 'Read the numbers, spot the pattern', src: '/photos/infographics-analyst.webp?v=gem1',
        alt: 'A woman in an office meeting room points to charts on a wall screen while four colleagues at the table take notes.', href: '/stories/?topic=insight', track: 'home-deck-insight' },
      { title: 'Basics', sub: 'The everyday charts, done carefully', src: '/photos/infographics-village-chart.webp?v=gem1',
        alt: 'A man stands by a bar chart on an easel in an open-sided village hall, talking to people seated on woven mats.', href: '/stories/?topic=basics', track: 'home-deck-basics' },
      { title: 'Learn', sub: 'Teach, practise, check', src: '/photos/infographics-classroom.webp?v=gem1',
        alt: 'A teacher points to a chart on a tablet while four secondary students in uniform work at their desks with notebooks.', href: '/stories/?topic=learn', track: 'home-deck-learn' }
    ], { ratio: 900 / 1200, label: 'Discover chart families' });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
