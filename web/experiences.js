/* ════════════════════════════════════════════════════════════════════════════
   EXPERIENCES (12-22, Eric: "where we will catalogue all our marketing
   experiences so people can go back and try them out").
     #/experiences             the catalogue
     #/experiences/<id>        that artist's homepage takeover
     #/experiences/<id>/enter  straight into the playable part (ids with `enter`)
   The last two are the HOME page with SD.visit = { id, enter } set by the
   router (app.js); themes.js shows that theme for the visit only — the choice
   saved from the Marketing menu is never touched. Leaving a playable one that
   was opened from here comes back here.
   ADDING ONE: a theme in themes.js + an entry below + images/mk/exp-<id>.jpg
   (playable: a 16:10 shot from inside · takeover: 700×1080, its two side
   zones next to each other). Newest first.
   ════════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const SD = window.SD, esc = SD.esc;
  const LIST = SD.EXPERIENCES = [
    { id: 'rari', artist: 'Sickboyrari', title: 'Night count', enter: 'Start the night', text: 'A mystery on night cameras. Talk to the animals, earn their trust and work out who did it.' },
    { id: 'slay', artist: 'Slayyyter', title: 'The room', enter: 'Enter the room', text: 'A 3D room you can walk around, with a jukebox, darts, arcade machines and anyone else who’s in there.' },
    { id: 'burial', artist: 'Burial', title: 'Sodium', text: 'Rain on the window. Tap the glass.' },
    { id: 'aero', artist: 'Aerosmith', title: 'Night Train to Boston', text: 'Tear the poster down and swing the pass.' },
    { id: 'nina', artist: 'Nina Jirachi', title: 'Heartware', text: 'Hover over the picture to decode it.' },
    { id: 'marias', artist: 'The Marías', title: 'Agua lenta', text: 'Stir the pond. The weather turns as you scroll.' },
    { id: 'top', artist: 'Twenty One Pilots', title: 'Paper Wings', text: 'Scroll to open the wings.' }
  ];
  // "slay/enter" → { id, enter } · anything not in the list → null
  SD.visitOf = arg => {
    const [id, go] = String(arg || '').split('/'), x = LIST.find(l => l.id === id);
    return x ? { id, enter: go === 'enter' && !!x.enter } : null;
  };

  const img = (x, w, h) => `<span class="ex-img"><img src="images/mk/exp-${x.id}.jpg" width="${w}" height="${h}" alt="" loading="lazy"></span>`;
  const words = x => `<h3>${esc(x.artist)}</h3><p class="ex-ttl">${esc(x.title)}</p><p class="ex-txt">${esc(x.text)}</p>`;
  SD.pages.experiences = function (view) {
    view.innerHTML = `
      <div class="xp ex">
        <section class="ex-hd"><h1 class="xp-name">Experiences</h1><p>Every artist takeover we’ve made. Come back and try them any time.</p></section>
        <section class="ex-big">${LIST.filter(x => x.enter).map(x => `
          <article class="ex-c">
            <a href="#/experiences/${x.id}/enter" tabindex="-1" aria-hidden="true">${img(x, 1280, 800)}</a>
            ${words(x)}
            <div class="ex-go"><a class="btn btn-play" href="#/experiences/${x.id}/enter">${esc(x.enter)}</a><a class="ex-see" href="#/experiences/${x.id}">See the homepage</a></div>
          </article>`).join('')}</section>
        <section class="ex-more"><h2 class="xp-h">Homepage takeovers</h2>
          <div class="ex-row">${LIST.filter(x => !x.enter).map(x => `<a class="ex-c" href="#/experiences/${x.id}">${img(x, 700, 1080)}${words(x)}</a>`).join('')}</div>
        </section>
        <section class="ex-note">Concept pieces by Spindeck. Some of the releases shown are made up.</section>
      </div>`;
  };
})();
