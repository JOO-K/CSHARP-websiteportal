// The case. Dot, a rabbit from the Beach lawn, was killed in the bus tunnel last night. Everybody on the hill saw
// a piece of it and nobody wants to be the one who told. Each animal (and a few people) has its own trust,
// 0 to 4, starting neutral at 2:
//   0  word gets round, nobody talks to the camera again (game over)
//   1  it will talk, and it will LIE
//   4  it tells you what it really saw
// Each question has one answer that earns trust and two that cost it. How you earn it differs per animal.
// All invented. Street and Rhode Island facts used as answers: Hellcat / Scat Pack = Dodge, Trackhawk = Jeep,
// Air Force 1 = Nike, Timbs = Timberland, RIPTA = the bus, bubbler = drinking fountain, coffee milk, Del's,
// wieners "all the way", VVS = a diamond clarity grade. ⚠ The rat's questions state facts about the artist
// (Sickboyrari is also known as Black Kray, his label is Goth Money Records, he is from Richmond, Virginia):
// have the artist's side confirm these before anything public.
export const VICTIM = 'Dot';
export const SUSPECTS = ['Coyote', 'Fox', 'Raccoon', 'Dog', 'Hawk', 'Cat'];
export const ANSWER = 'coyote';

const R = (q, good, bad1, bad2, yes, no) => ({ q, good, bad: [bad1, bad2], yes, no });
export const CAST = {
  cow: { name: 'The cows', how: 'They only talk to people who know cars.',
    greet: ['We said what we said. Go on.', 'You are not from the hill. You know cars?', 'Car person. Good. Stand where we can see you.'],
    rounds: [
      R('Easy one. What is a Hellcat, and who builds it?', 'A supercharged Dodge.', 'A Ford. The fast Mustang.', 'Some kind of wild cat.', 'Mm. Dodge. Go on.', 'A what? No. No.'),
      R('Trackhawk. Whose badge is on it?', 'Jeep.', 'Chevy.', 'Tesla.', 'Jeep. A truck that thinks it is a Hellcat. Correct.', 'You are guessing. We can smell guessing.'),
      R('Scat Pack. Same family as the Hellcat, or a different house?', 'Same family. Dodge.', 'Different. That is a Ford thing.', 'That is a rap group.', 'Same house. You have sat in one.', 'Wrong house. We are done chewing on this.'),
    ],
    clue: 'It ran. Four legs, low, fast, straight down Waterman toward the tunnel. Nothing with wings runs like that.',
    lie: 'It came from above. Big wings. Dropped on her like a bag of flour.', tag: 'Ran on four legs' },
  squirrel: { name: 'The squirrel', how: 'Sneakers. It watches feet all day.',
    greet: ['I am busy. Roof stuff.', 'You look up. Most do not. What is on your feet?', 'Okay, okay, you are alright. Ask.'],
    rounds: [
      R('Forces. All white. Who makes them?', 'Nike. Air Force 1s.', 'Adidas.', 'The army.', 'Nike. Clean answer.', 'Nah. NAH. Wrong shelf.'),
      R('Somebody says they copped Timbs. What did they buy?', 'Timberland boots.', 'A watch.', 'Tickets.', 'Boots. Wheat ones, probably.', 'You have never been outside in winter.'),
      R('Shoes look right, box looks wrong, price is too good. What are they?', 'Reps. Fakes.', 'A collab.', 'Player exclusives.', 'Reps. You know.', 'You would have bought them. I am sad for you.'),
    ],
    clue: 'I saw the tail from up here. Thick, one colour, tip dragging. No rings on it. I know rings, I live next to one.',
    lie: 'Striped tail. Rings all the way down. You know who has that.', tag: 'Bushy tail, no rings' },
  pigeon: { name: 'The pigeons', how: 'Locals only. Know the city.',
    greet: ['Coo. No.', 'You ride the bus or you drive in?', 'You are basically from here. Sit.'],
    rounds: [
      R('The bus. What do we call it here?', 'RIPTA.', 'The T.', 'The Metro.', 'RIPTA. Late, but ours.', 'That is Boston. Go to Boston.'),
      R('You are thirsty in a school hallway. What do you drink from?', 'The bubbler.', 'The spigot.', 'The cooler.', 'Bubbler. Say it again, it is nice.', 'Nobody here has ever said that.'),
      R('What goes straight through this hill, buses only?', 'The tunnel, Thayer down to North Main.', 'The highway.', 'The subway.', 'The tunnel. Where it happened.', 'We do not have one of those. You are lost.'),
    ],
    clue: 'We heard it pass under the wire. No tag, no bell, nothing on its neck. Pets jingle. This did not.',
    lie: 'It jingled. Collar, tags, the lot. Somebody owns that animal.', tag: 'No collar, no bell' },
  raccoon: { name: 'The raccoon', how: 'Food. He lives in the mart.',
    greet: ['Store is closed to you.', 'You eating or you asking?', 'My guy. Anything on the shelf, it is yours.'],
    rounds: [
      R('Coffee milk. What is it?', 'Milk with coffee syrup. The state drink.', 'A latte.', 'Cold brew with oat milk.', 'Syrup. Yes. Autocrat, if you are serious.', 'Get out of my store with a latte.'),
      R('Wieners, all the way. What is on them?', 'Mustard, meat sauce, onions, celery salt.', 'Ketchup and relish.', 'Cheese and bacon.', 'Up the arm. Correct.', 'Ketchup. On a wiener. In Rhode Island.'),
      R('Summer, a paper cup, lemon. What is it?', 'Del\'s. Frozen lemonade.', 'A slushie.', 'Italian soda.', 'Del\'s. No straw, you squeeze the cup.', 'You have never had a summer here.'),
    ],
    clue: 'Was not me, I was on this counter all night, ask the fridge. What went past the window was bigger than me. Bigger than the fox. Long legs. Grey.',
    lie: 'Small. Red. Pointy face. You know. Him.', tag: 'Bigger than a fox, grey, long legs' },
  deer: { name: 'The deer', how: 'Jewellery. She stands in the gallery because of the light.',
    greet: ['Please do not point that at me.', 'The lights in here are kind. Do you know stones?', 'You have an eye. Come closer.'],
    rounds: [
      R('VVS. What are they telling you about the stone?', 'Its clarity. Flaws too small to see.', 'Its weight.', 'That it is fake.', 'Very, very slight. Yes.', 'You would be sold glass.'),
      R('A watch is called a plain jane. Why?', 'No diamonds added. Factory.', 'It is a cheap brand.', 'It is for women.', 'Left how it was made. The best way.', 'That is not it at all.'),
      R('And a watch that is bust down?', 'Covered in diamonds after it was made.', 'Broken.', 'Sold at a discount.', 'Iced until you cannot read the time.', 'You are thinking of a clock.'),
    ],
    clue: 'The cat was on the library steps until sunrise, I watched her through the glass. Whatever did it came down off the hill, out of the trees. Not out of a house.',
    lie: 'The cat left her steps at midnight. I saw her go. She came back licking her paws.', tag: 'The cat never left the steps. It came from the hill.' },
  crow: { name: 'The crow', how: 'The code. Say less.',
    greet: ['Caw. Keep walking.', 'You talk a lot for a camera. Let us see.', 'You know how to act. Listen then.'],
    rounds: [
      R('Twelve pulls up and asks what you saw. What do you say?', 'Nothing. I did not see anything.', 'Everything, with names.', 'I ask what the reward is.', 'That is the right amount of words.', 'And that is why nobody tells you things.'),
      R('The opps. Who are they?', 'The other side. Whoever is against you.', 'The police.', 'Your cousins.', 'Yes. Everybody has some.', 'No.'),
      R('Somebody says they are chasing the bag. What are they after?', 'Money.', 'Luggage.', 'A person.', 'Money. Always.', 'You are new to everything.'),
    ],
    clue: 'After, it sat by the tower and sang. One long howl, straight up. Hawks do not howl. Dogs round here bark.',
    lie: 'It barked. Twice. Like something that sleeps indoors.', tag: 'It howled' },
  rat: { name: 'The rat', how: 'Music. He hears every car that goes through the tunnel.',
    greet: ['Nope.', 'You hear that, from the car up top? You know who that is?', 'You listen. I respect it.'],
    rounds: [
      R('Sickboyrari. What else do they call him?', 'Black Kray.', 'Young Kray.', 'Rari Wayne.', 'Kray. Yes.', 'No. Go home and listen.'),
      R('Whose records? What is the label?', 'Goth Money.', 'Dark Money.', 'Goth Boi.', 'Goth Money Records. The G with the line through it.', 'Close does not count down here.'),
      R('Where is he from?', 'Richmond, Virginia.', 'Atlanta.', 'Providence.', 'RVA. Right.', 'I wish. No.'),
    ],
    clue: 'I was a foot away. I saw its ribs, every one. That animal had not eaten in a week. It was not hate. It was hunger.',
    lie: 'It was fat and it was laughing. Did it for fun. Did not even eat.', tag: 'Starving. Ribs showing.' },
  fox: { name: 'The fox', suspect: 1, how: 'Slang. If you talk straight at him he bolts.',
    greet: ['Everybody thinks it was me. Bye.', 'Before you ask: no. Now, can you even talk?', 'You are alright. Ask it sideways.'],
    rounds: [
      R('Somebody says "that is cap". What did they just call it?', 'A lie.', 'A hat.', 'The limit.', 'A lie. Lot of that going round tonight.', 'Cap.'),
      R('He finessed it. What did he do?', 'Talked his way into getting it.', 'Broke it.', 'Paid full price.', 'Smooth. Like me. But I did not do THIS.', 'You could not finesse a door open.'),
      R('Keep it on the low. Meaning?', 'Keep it quiet.', 'Keep it cheap.', 'Keep it on the floor.', 'Quiet. Good. So, quietly:', 'Loud AND wrong.'),
    ],
    clue: 'Look at my coat. Red. What passed me on Prospect was grey, and a head taller. And it said sorry as it went. Who says sorry?',
    lie: 'It was the dog. The museum dog. Slipped his lead. I saw the collar shine.', tag: 'Grey, taller than the fox, said sorry' },
  cat: { name: 'The cat', suspect: 1, how: 'She asks things with no answer. Admit what you do not know.',
    greet: ['I am asleep.', 'I get fed twice a day. Why would I? Still. Indulge me.', 'Honest. Rare. Sit on the step.'],
    rounds: [
      R('How many books are in that library behind me?', 'I do not know.', 'Forty thousand exactly.', 'Seven.', 'Good. Neither do I.', 'You made that up. I can tell.'),
      R('What am I thinking about?', 'No idea.', 'Fish.', 'Me.', 'Correct. You have no idea.', 'How dare you.'),
      R('Did I do it?', 'I cannot say yet.', 'Yes.', 'No, never, you are perfect.', 'That is the only honest answer.', 'You do not know that. Do not say what you do not know.'),
    ],
    clue: 'The dog wears a collar. I wear a bell. What went by wore nothing, and it was thin. I could hear it breathing from here.',
    lie: 'I heard wings. A big bird. I would look up, if I were you.', tag: 'Wore nothing. Thin.' },
  dog: { name: 'The museum dog', suspect: 1, how: 'Loyalty.',
    greet: ['I do not know you.', 'I am working. You loyal to anybody?', 'Good. Good person. I can smell it.'],
    rounds: [
      R('Your day one. Who is that?', 'The friend who was there from the start.', 'Your boss.', 'Somebody you met today.', 'From the start. Yes.', 'That is not a friend.'),
      R('Your friend is wrong, loudly, in front of people. What do you do?', 'Stand next to them. Tell them after.', 'Tell everyone they are wrong.', 'Leave.', 'After. In private. Yes.', 'I would not walk with you.'),
      R('Somebody offers you a better house to guard. What do you say?', 'I am good where I am.', 'How much?', 'Yes, right now.', 'Good where you are. Me too.', 'Hm. I see.'),
    ],
    clue: 'I smelled the tunnel mouth this morning. Wild. Not a pet, not from a yard. It smelled like the ravine and an empty stomach.',
    lie: 'It smelled like the mart. Candy and bins. You know who lives in there.', tag: 'Smelled wild, not a pet' },
  hawk: { name: 'The hawk', suspect: 1, how: 'She hates long answers. Shortest one wins.',
    greet: ['No.', 'Short answers.', 'Efficient. Proceed.'],
    rounds: [
      R('Why are you here?', 'Dot.', 'Well, I was hoping we could talk through last night.', 'It is kind of a long story, actually.', 'Good.', 'Too long.'),
      R('Do you think I did it?', 'Maybe.', 'I would never want to accuse anyone without evidence.', 'People say hawks do that sort of thing, so.', 'Fair.', 'Words. So many words.'),
      R('What do you want?', 'What you saw.', 'Just your honest perspective, when you have a second.', 'Whatever you feel comfortable sharing.', 'Fine.', 'I stopped listening.'),
    ],
    clue: 'I hunt by day. I leave nothing. This was night, and it left most of her. Something that had forgotten how to eat.',
    lie: 'Raccoon. Hands like a person. Ask him about his hands.', tag: 'Night kill, messy. Not a hawk.' },
  coyote: { name: 'The coyote', suspect: 1, how: 'He does not want to be judged.',
    greet: ['Do not look at me.', 'I have not seen anything. I do not see much any more.', 'You are not here to hang me. Okay.'],
    rounds: [
      R('You ever been hungry? Not late for dinner. Hungry.', 'No. But I believe you.', 'Sure, I skipped lunch today.', 'Everybody gets hungry. Not everybody kills.', 'Thank you for not pretending.', 'Then you do not know anything.'),
      R('They cut the ravine down in spring. Where do you think the mice went?', 'Gone. With everything that ate them.', 'Somewhere nicer, probably.', 'That is not my problem.', 'Gone. All of it.', 'Go back up the tunnel.'),
      R('If I told you something, what would you do with it?', 'Write down what is true. That is all.', 'Tell everyone right away.', 'Depends what it is worth.', 'True is fine. I can live with true.', 'I thought so.'),
    ],
    clue: 'Nine days. I had not eaten in nine days. She was right there and she was not afraid of me. I said sorry. I said it the whole time.',
    lie: 'I heard it was the fox. Everybody says the fox.', tag: 'Nine days without food. He said sorry.' },
  // people. They were not in the tunnel, but they live here.
  student: { name: 'The student', person: 1, how: 'Art school. Prove you have been up the hill.',
    greet: ['I have a crit at nine. No.', 'Are you filming me? Whatever. Do you even go here?', 'Okay you are fine. What.'],
    rounds: [
      R('What does RISD stand for?', 'Rhode Island School of Design.', 'Rhode Island State Dorms.', 'It is somebody\'s name.', 'Yes. Say "riz-dee", never the letters.', 'Oh my god.'),
      R('What is a crit?', 'Everyone stands round your work and takes it apart.', 'A grade.', 'A kind of pencil.', 'For six hours. Yes.', 'You have never cried in a studio.'),
      R('Who is the mascot?', 'Scrotie.', 'A bear.', 'A ram.', 'Scrotie. Sadly. Proudly.', 'That is the school up the hill.'),
    ],
    clue: 'They cleared the ravine behind the dorms in April, for a building. Whatever lived in there has had nowhere to eat since. We used to hear them at night. Not lately.',
    lie: 'Honestly I heard a dog got loose from one of the Benefit Street houses. Big one.', tag: 'The ravine was cleared in spring' },
  elder: { name: 'The neighbours', person: 1, how: 'Old Rhode Island. Know what things are called.',
    greet: ['We are sitting. Go on.', 'You are up late. You from here?', 'Sit down, there is room on the step.'],
    rounds: [
      R('You order a cabinet. What do they hand you?', 'A milkshake.', 'A piece of furniture.', 'A coffee, black.', 'A coffee cabinet, if you have sense.', 'Hm. No.'),
      R('And a grinder?', 'A long sandwich.', 'A coffee machine.', 'A skateboard trick.', 'Sandwich. Good.', 'Not here it is not.'),
      R('Quahog. What is it?', 'A clam.', 'A pig.', 'A town in a cartoon.', 'A clam. Stuffed, they are stuffies.', 'Go home.'),
    ],
    clue: 'Around three we heard it. One howl, long, from up by the tower. Thirty years on this step and we never heard that on the hill before.',
    lie: 'A hawk took her. We saw the shadow go over the steeple.', tag: 'One howl, around three, by the tower' },
  clerk: { name: 'The clerk', person: 1, how: 'How you treat people in a shop.',
    greet: ['We are closing.', 'You buying something?', 'Take your time. You want a coffee milk?'],
    rounds: [
      R('Somebody is fifty cents short. What do you do?', 'Cover it. They will be back.', 'Send them home.', 'Take something off them instead.', 'They always come back. Yes.', 'Not in my shop.'),
      R('A kid pockets a candy bar. You call twelve?', 'No. I talk to him.', 'Yes, straight away.', 'I post his picture on the door.', 'You talk to him. His mother comes in here.', 'Over a candy bar.'),
      R('A regular wants it on the arm till Friday. Meaning?', 'On credit. They pay later.', 'Carried out to the car.', 'For free, forever.', 'Till Friday. And they do pay.', 'No.'),
    ],
    clue: 'The raccoon was on my counter from midnight to six. It is on the tape, I will show anybody. Whatever you are after, it is not him.',
    lie: 'The raccoon slipped out the back around two. Came back wet.', tag: 'The raccoon never left the mart' },
};

// Who stands where. near = [camera id, facing (0 N, 1 E, 2 S, 3 W), metres ahead, metres to the right]: the animal
// stands in front of that camera and faces it. on = something to stand on ('bin', 'box', 'post'). spot = a named
// perch from town.js. at = [x, z]. s = size. who = the cast member a click talks to (none = just living here).
export const PLACES = [
  // the ones who saw something: each right in front of a camera
  ['cow', 'cow', { near: ['hill', 0, 8.5, -1.6] }], ['cow', 'cow', { near: ['hill', 0, 11.5, 2.6], graze: 1 }], ['cow', 'cow', { near: ['hill', 1, 7, 1.8] }], ['cow', 'cow', { near: ['beach', 1, 7, 2.2] }], ['cow', 'cow', { near: ['angell', 2, 9, 1], graze: 1 }], ['cow', 'cow', { near: ['benefit', 1, 9, -1.6] }],
  ['squirrel', 'squirrel', { near: ['benefit', 0, 3.6, 1.7], on: 'box', s: 1.7 }], ['squirrel', 'squirrel', { near: ['upper', 3, 3.8, -1.8], on: 'bin', s: 1.7 }], ['squirrel', 'squirrel', { spot: 'carrEave' }], ['squirrel', 'squirrel', { spot: 'wire' }], ['squirrel', 'squirrel', { spot: 'houseRoof' }], ['squirrel', 'squirrel', { spot: 'upperRoof' }], ['squirrel', 'squirrel', { spot: 'martRoof' }],
  ['pigeon', 'pigeon', { near: ['market', 3, 3.6, -.9], s: 1.6 }], ['pigeon', 'pigeon', { near: ['market', 3, 4.3, .5], s: 1.6 }], ['pigeon', 'pigeon', { near: ['market', 3, 5, -1.9], s: 1.6 }], ['pigeon', 'pigeon', { near: ['market', 3, 3.2, 1.6], on: 'bin', s: 1.6 }], ['pigeon', 'pigeon', { near: ['market', 1, 4.4, 1.4], s: 1.6 }], ['pigeon', 'pigeon', { near: ['college', 0, 4, -1], s: 1.6 }], ['pigeon', 'pigeon', { spot: 'wire3' }], ['pigeon', 'pigeon', { spot: 'wire4' }], ['pigeon', 'pigeon', { spot: 'stop' }],
  ['raccoon', 'raccoon', { near: ['s1', 0, 4.2, .9], on: 'box', sit: 1, s: 1.3 }],
  ['deer', 'deer', { near: ['m1', 0, 5.5, 1.3] }], ['dog', 'dog', { near: ['m1', 0, 3.8, -1.3], sit: 1 }],
  ['crow', 'crow', { near: ['prospect', 1, 3.6, -1.6], on: 'bin', s: 1.5 }], ['crow', 'crow', { near: ['prospect', 2, 4, 1.5], on: 'post', s: 1.5 }], ['crow', 'crow', { spot: 'tower' }], ['crow', 'crow', { spot: 'wire2' }],
  ['rat', 'rat', { near: ['t2', 0, 3.2, 1.3], s: 2 }], ['rat', 'rat', { near: ['t1', 0, 3.4, -1.2], s: 2 }], ['rat', null, { near: ['t2', 0, 6, -2], s: 1.6 }],
  ['fox', 'fox', { near: ['chill', 1, 5.5, -1.4], sit: 1, s: 1.15 }],
  ['cat', 'cat', { near: ['athen', 2, 4.2, 1.2], on: 'box', sit: 1, s: 1.4 }],
  ['hawk', 'hawk', { near: ['gates', 1, 3.8, 1.5], on: 'post', s: 1.5 }],
  ['coyote', 'coyote', { near: ['t3', 0, 6, .7], sit: 1 }],
  // just living here, close to the lens too
  ['buck', null, { near: ['gates', 0, 7, 2.6] }], ['deer', null, { near: ['prospect', 2, 9, -2] }], ['fawn', null, { near: ['prospect', 2, 8, -.6] }], ['deer', null, { near: ['upper', 1, 8, 1.6], graze: 1 }], ['deer', null, { near: ['angell', 3, 9, -1.5] }], ['buck', null, { near: ['pangell', 3, 8, 1.6] }],
  ['deer', null, { near: ['thayer', 3, 9, -2] }], ['fawn', null, { near: ['thayer', 3, 10, -.4] }], ['deer', null, { near: ['college', 1, 9, 1.8], graze: 1 }], ['buck', null, { at: [41, 13], face: 250 }], ['deer', null, { at: [44, 16.5], face: 230, graze: 1 }],
  ['goose', null, { near: ['market', 3, 7, 2.6], s: 1.3 }], ['goose', null, { near: ['market', 3, 8, 1.2], s: 1.3 }], ['goose', null, { near: ['college', 3, 6, -1.6], s: 1.3 }], ['gull', null, { spot: 'rail' }], ['gull', null, { near: ['market', 2, 4, -1.6], on: 'bin', s: 1.5 }], ['gull', null, { spot: 'hallRoof' }],
  ['owl', null, { spot: 'churchRoof' }], ['owl', null, { spot: 'listRoof' }], ['owl', null, { near: ['beach', 0, 4, 1.6], on: 'post', s: 1.4 }], ['owl', null, { near: ['chill', 3, 4.2, -1.7], on: 'post', s: 1.4 }],
  ['skunk', null, { near: ['tangell', 0, 5, 1.6], s: 1.4 }], ['skunk', null, { near: ['church', 1, 5, -2.2], s: 1.4 }], ['possum', null, { near: ['benefit', 2, 4.5, -1.6], s: 1.5 }], ['possum', null, { near: ['pangell', 2, 5, 1.4], s: 1.5 }], ['possum', null, { near: ['upper', 1, 4, -2], on: 'bin', s: 1.4 }],
  ['raccoon', null, { near: ['tangell', 3, 5, -1.8], s: 1.3 }], ['raccoon', null, { near: ['athen', 3, 5, 1.6], on: 'bin', s: 1.3 }], ['cat', null, { near: ['beach', 2, 4.5, -1.5], sit: 1, s: 1.4 }], ['cat', null, { near: ['angell', 1, 4.5, 1.6], on: 'box', sit: 1, s: 1.4 }],
  ['coyote', null, { near: ['pangell', 0, 11, -1] }], ['fox', null, { near: ['college', 0, 7, 2], s: 1.15 }], ['pigeon', null, { spot: 'museumRoof' }], ['rat', null, { near: ['thayer', 2, 4, -1.6], s: 2 }], ['rat', null, { near: ['thayer', 2, 4.6, -.9], s: 2 }],
  // people. They do not see the camera.
  ['person', 'student', { near: ['market', 0, 6, 3.0], phone: 1 }], ['person', 'elder', { near: ['church', 0, 4.9, -2.5], sit: 1, y: .2 }], ['person', 'elder', { near: ['church', 0, 5.0, -1.5] }], ['person', 'student', { near: ['benefit', 3, 7, 3.0], phone: 1 }],
  ['person', null, { near: ['tangell', 1, 3.6, -2.6] }], ['person', 'student', { near: ['tangell', 1, 3.9, -1.6], phone: 1 }], ['person', null, { near: ['thayer', 1, 3.8, 2.4] }], ['person', 'student', { near: ['thayer', 0, 8, 3.0], phone: 1 }], ['person', null, { near: ['prospect', 0, 8, -3.6] }],
  ['person', 'student', { near: ['gates', 3, 7, -3.0], phone: 1 }], ['person', null, { near: ['athen', 0, 8, 3.6] }], ['person', 'clerk', { near: ['s1', 0, 5.6, 3.2] }], ['person', null, { near: ['m2', 0, 6, -2.6] }],
  ['person', null, { walk: [-50, 48, -5.7, 1.1] }], ['person', null, { walk: [46, -50, 5.7, 1.25] }], ['person', null, { walk: [-22, 50, -22.4, 1.0] }], ['person', null, { walk: [-50, 18, 22.4, 1.15] }], ['person', null, { walk: [50, -20, -33.7, 1.2] }],
];
export const PEOPLE = ['They do not look up.', 'Earphones in. They walk past the pole.', 'They are looking at a phone.', 'People never look at the cameras.'];
export const IDLE = ['It looks into the lens and says nothing.', 'It does not know you.', 'It chews. It is not going to help.', 'It was not here last night. It says so twice.'];
