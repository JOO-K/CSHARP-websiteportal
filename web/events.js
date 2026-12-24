/* Spindeck desktop — FESTIVALS for Trending's Events (12-23). [name, id, usual month, place, line, first year, genres].
   ⚠ MOCK: real festivals in their usual month, NOT announced dates or line-ups. Check before anything public. */
(function () {
  'use strict';
  const SD = window.SD;
  const E = [
    ['Coachella', 'coachella', 'Apr', 'Indio, CA', 'Two weekends in the desert', 1999, 'Pop Electronic Indie Hip-Hop Alternative'],
    ['Primavera Sound', 'primavera', 'Jun', 'Barcelona, Spain', 'By the sea, till sunrise', 2001, 'Indie Alternative Electronic Pop Experimental'],
    ['Governors Ball', 'govball', 'Jun', 'New York, NY', 'Three days in Queens', 2011, 'Pop Hip-Hop Indie'],
    ['Roskilde', 'roskilde', 'Jul', 'Roskilde, Denmark', 'Eight days, one orange tent', 1971, 'Rock Alternative World'],
    ['Fuji Rock', 'fujirock', 'Jul', 'Naeba, Japan', 'Up in the mountains', 1997, 'Rock Alternative Indie'],
    ['Lollapalooza', 'lollapalooza', 'Aug', 'Chicago, IL', 'Grant Park, four days', 1991, 'Alternative Pop Rock Hip-Hop'],
    ['Outside Lands', 'outsidelands', 'Aug', 'San Francisco, CA', 'Golden Gate Park in the fog', 2008, 'Indie Pop R&B Alternative'],
    ['Austin City Limits', 'acl', 'Oct', 'Austin, TX', 'Zilker Park, two weekends', 2002, 'Rock Indie Country Folk'],
    ['Glastonbury', 'glastonbury', 'Jun', 'Pilton, England', 'A farm, for five days', 1970, 'Rock Pop Indie World'],
    ['Summer Sonic', 'summersonic', 'Aug', 'Tokyo, Japan', 'Tokyo and Osaka at once', 2000, 'Pop Rock'],
    ['Isle of Wight', 'isleofwight', 'Jun', 'Newport, England', 'Over on the ferry', 1968, 'Rock Pop'],
    ['Rock am Ring', 'rockamring', 'Jun', 'Nürburg, Germany', 'Beside the racetrack', 1985, 'Rock Metal Punk'],
    ['Sónar', 'sonar', 'Jun', 'Barcelona, Spain', 'By day and by night', 1994, 'Electronic Experimental'],
    ['Movement', 'movement', 'May', 'Detroit, MI', 'Techno, back home', 2000, 'Electronic'],
    ['Dekmantel', 'dekmantel', 'Aug', 'Amsterdam, Netherlands', 'Out in the woods', 2013, 'Electronic'],
    ['Wireless', 'wireless', 'Jul', 'London, England', 'Finsbury Park', 2005, 'Hip-Hop R&B'],
    ['Splash!', 'splash', 'Jul', 'Gräfenhainichen, Germany', 'Among the old diggers', 1998, 'Hip-Hop'],
    ['Summer Smash', 'summersmash', 'Jun', 'Chicago, IL', 'Three days of rap', 2018, 'Hip-Hop'],
    ['Roots Picnic', 'rootspicnic', 'May', 'Philadelphia, PA', 'The Roots’ own party', 2008, 'Hip-Hop R&B'],
    ['Essence Festival', 'essence', 'Jul', 'New Orleans, LA', 'Inside the Superdome', 1995, 'R&B'],
    ['North Sea Jazz', 'northsea', 'Jul', 'Rotterdam, Netherlands', 'Three nights by the harbour', 1976, 'Jazz R&B'],
    ['Montreux Jazz', 'montreux', 'Jul', 'Montreux, Switzerland', 'Two weeks on the lake', 1967, 'Jazz R&B'],
    ['Newport Jazz', 'newportjazz', 'Aug', 'Newport, RI', 'At the fort, on the water', 1954, 'Jazz'],
    ['Montreal Jazz', 'montrealjazz', 'Jun', 'Montreal, Canada', 'Downtown, in the streets', 1980, 'Jazz'],
    ['New Orleans Jazz Fest', 'jazzfest', 'Apr', 'New Orleans, LA', 'Out at the fairgrounds', 1970, 'Jazz R&B Folk'],
    ['Newport Folk', 'newportfolk', 'Jul', 'Newport, RI', 'Where Dylan went electric', 1959, 'Folk Country'],
    ['Telluride Bluegrass', 'telluride', 'Jun', 'Telluride, CO', 'In a box canyon', 1974, 'Folk Country'],
    ['Green Man', 'greenman', 'Aug', 'Crickhowell, Wales', 'Under the Black Mountains', 2003, 'Folk Indie'],
    ['Celtic Connections', 'celtic', 'Jan', 'Glasgow, Scotland', 'All over the city', 1994, 'Folk World'],
    ['Stagecoach', 'stagecoach', 'Apr', 'Indio, CA', 'Coachella’s field, in boots', 2007, 'Country'],
    ['CMA Fest', 'cmafest', 'Jun', 'Nashville, TN', 'All of downtown', 1972, 'Country'],
    ['C2C', 'c2c', 'Mar', 'London, England', 'Country to Country', 2013, 'Country'],
    ['Hellfest', 'hellfest', 'Jun', 'Clisson, France', 'Six stages of loud', 2006, 'Metal Punk Rock'],
    ['Wacken Open Air', 'wacken', 'Aug', 'Wacken, Germany', 'A village, turned up', 1990, 'Metal'],
    ['Download', 'download', 'Jun', 'Donington Park, England', 'On the racetrack', 2003, 'Metal Rock Punk'],
    ['Roadburn', 'roadburn', 'Apr', 'Tilburg, Netherlands', 'Heavy, slow and strange', 1999, 'Metal Experimental'],
    ['Riot Fest', 'riotfest', 'Sep', 'Chicago, IL', 'Douglass Park', 2005, 'Punk Alternative Rock'],
    ['The Fest', 'thefest', 'Oct', 'Gainesville, FL', 'Every bar in town', 2002, 'Punk'],
    ['Punk Rock Bowling', 'prb', 'May', 'Las Vegas, NV', 'Bands, and bowling', 1999, 'Punk'],
    ['Pitchfork Paris', 'pitchforkparis', 'Nov', 'Paris, France', 'Clubs across the city', 2011, 'Indie Alternative'],
    ['WOMAD', 'womad', 'Jul', 'England', 'Music from everywhere', 1982, 'World'],
    ['Gnaoua Festival', 'gnaoua', 'Jun', 'Essaouira, Morocco', 'On the Atlantic walls', 1998, 'World'],
    ['Rototom Sunsplash', 'rototom', 'Aug', 'Benicàssim, Spain', 'A week of reggae', 1994, 'World'],
    ['BBC Proms', 'proms', 'Jul', 'London, England', 'Eight weeks at the Albert Hall', 1895, 'Classical Soundtrack'],
    ['Salzburg Festival', 'salzburg', 'Jul', 'Salzburg, Austria', 'Mozart’s home town', 1920, 'Classical'],
    ['Tanglewood', 'tanglewood', 'Jul', 'Lenox, MA', 'On the lawn', 1937, 'Classical Soundtrack'],
    ['Verbier', 'verbier', 'Jul', 'Verbier, Switzerland', 'High in the Alps', 1994, 'Classical'],
    ['Kraków Film Music Festival', 'fmf', 'May', 'Kraków, Poland', 'Scores, played live', 2008, 'Soundtrack'],
    ['Big Ears', 'bigears', 'Mar', 'Knoxville, TN', 'Theatres and churches', 2009, 'Experimental Jazz Classical'],
    ['Unsound', 'unsound', 'Oct', 'Kraków, Poland', 'A week in the dark', 2003, 'Experimental Electronic'],
    ['Le Guess Who?', 'leguesswho', 'Nov', 'Utrecht, Netherlands', 'Borderless, all over town', 2007, 'Experimental World'],
    ['Rewire', 'rewire', 'Apr', 'The Hague, Netherlands', 'New and adventurous', 2011, 'Experimental'],
  ].map(e => ({ name: e[0], slug: e[1], mon: e[2], where: e[3], tag: e[4], since: e[5], g: e[6].split(' ') }));
  // a vibe → the genre whose festivals fit it; a sub-vibe's own word wins. '' = no events (nobody camps for Christmas)
  const VIBE = { 'Chill': 'Indie', 'Late night': 'Electronic', 'Gym': 'Hip-Hop', 'House party': 'Electronic', 'Christmas party': '', 'Road trip': 'Rock', 'Rainy day': 'Indie', 'Heartbreak': 'Pop', 'Studying': 'Classical', 'Coffee shop': 'Folk', 'Dinner with friends': 'Jazz', 'Summer': 'Pop', 'Feel good': 'R&B' };
  const WORD = [[/grime|rap|hip-hop|phonk|boxing/i, 'Hip-Hop'], [/metal/i, 'Metal'], [/emo|angry/i, 'Punk'], [/jazz|crooner|blues/i, 'Jazz'], [/soul|r&b|funk|slow jams|gospel|disco$/i, 'R&B'],
    [/techno|house|hardstyle|dubstep|trip-hop|after hours|electronic|downtempo|synthwave|night drive|ibiza|ambient|asleep|dancing|hyperpop/i, 'Electronic'], [/country/i, 'Country'], [/folk|acoustic/i, 'Folk'], [/classic rock|desert|^rock|throwbacks/i, 'Rock'],
    [/indie|shoegaze|dreamy|bedroom pop/i, 'Indie'], [/piano|classical/i, 'Classical'], [/video games/i, 'Soundtrack'], [/bossa|french|italian|reggaeton|afrobeats|dancehall|surf bar/i, 'World'], [/pop|singalong/i, 'Pop']];
  // the next one first, each with the year it's next on
  const MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '), MAX = 12, now = new Date(), away = e => (MON.indexOf(e.mon) - now.getMonth() + 11) % 12;
  const soon = l => l.map(e => Object.assign({ year: now.getFullYear() + (MON.indexOf(e.mon) > now.getMonth() ? 0 : 1) }, e)).sort((a, b) => away(a) - away(b) || (a.name < b.name ? -1 : 1));
  SD.eventsFor = function (tab, w, sub) {
    if (tab === 'Decade') {   // the ones that began in it, then the ones already going
      const d = w.length === 3 ? 1900 + parseInt(w, 10) : parseInt(w, 10), born = E.filter(e => e.since >= d && e.since < d + 10);
      return soon(born.concat(E.filter(e => e.since < d).sort((a, b) => b.since - a.since)).slice(0, MAX));
    }
    if (tab !== 'Vibe' && tab !== 'Genre') return soon(E.slice(0, MAX));
    const hit = tab === 'Vibe' && VIBE[w] !== '' && sub ? WORD.find(x => x[0].test(sub)) : null, g = tab === 'Genre' ? w : hit ? hit[1] : VIBE[w];
    return g ? soon(E.filter(e => e.g.indexOf(g) >= 0).sort((a, b) => a.g.indexOf(g) - b.g.indexOf(g)).slice(0, MAX)) : [];
  };
})();
