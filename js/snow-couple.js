// The crow notices the space between their branches, not just their centres.
const lines = {
    touching: [
        "aren't you two cold? oh. right. you're snowmen.",
        "he asked if she was cold. mate. you're both snowmen.",
        "she took his hand. lovely. that twig was part of my nest.",
        "he tried to kiss her. i think their branches are tangled.",
        "she said 'come closer'. any closer and you're one snowman.",
        "he's got his arm around her. took him all winter.",
        "i'll look away while you kiss. i've got an eye on each side. bear with me.",
        "get a room, you two. actually, don't. there's heating."
    ],
    near: [
        "i asked how they met. both pointed at you.",
        "he asked if he could walk her home. i had a look. no legs.",
        "she said she liked his smile. he hasn't got one. he's thrilled.",
        "he brought her a snowflake. i don't think she knows which one.",
        "she called him her boyfriend. he's been standing a bit taller since.",
        "he asked me to sing something romantic. have you heard me?",
        "he said 'i love you' very quietly. she heard. so did the ferry.",
        "she's cold. give her your jacket. oh. you came like that."
    ],
    apart: [
        "she's waiting for him to make the first move. this could take a while.",
        "she said 'sit next to me'. he left room for her entire family.",
        "he asked me to find out if she likes him. she's your girlfriend.",
        "she wants him to come closer. could you give him a hand? he has twigs.",
        "he saved her a seat. she saved him one too. now look at them.",
        "he's trying to play it cool. he's made of snow. that's plenty.",
        "she blew him a kiss. it landed on me. do i give it back?"
    ],
    far: [
        "they said they're seeing each other. on a clear day, maybe.",
        "he asked me to tell her he misses her. i just got back from telling him.",
        "she sent him a kiss. i'm halfway there. which one was he?",
        "he said he'd meet her halfway. i seem to be the only one here.",
        "she said she needed a little space. darling, he took you very seriously.",
        "he keeps asking if she's cold. shall i remind him what she's made of?",
        "he wrote her name in the snow. she needs binoculars."
    ],
    shores: [
        "he's in karaköy. she's in kadıköy. i've seen this relationship before.",
        "she asked if he could see her waving. he said yes. he's lying.",
        "he missed the last ferry. she sat on the other side and missed it too.",
        "he says 'goodnight'. i fly all the way over. she says 'you hang up first'.",
        "he offered to swim across for her. someone tell him how snow works.",
        "she's dating a little white dot on the other shore. nice lad.",
        "she asked how far he'd go for love. apparently i'm going instead."
    ],
    closer: [
        "there. tell her yourself. i'm done carrying love letters.",
        "she kept a spot for him. look, he fits.",
        "he finally made it over. now he's too shy to say anything.",
        "she said she missed him. you took care of that.",
        "he's close enough to hear her now. unfortunately, so am i."
    ],
    farther: [
        "she asked for a minute alone. i think she meant with him.",
        "they were about to kiss. what did you do that for?",
        "he'd just worked up the nerve to tell her, too.",
        "right. back to carrying love letters.",
        "she still has his hand. should i go get it?"
    ],
    herScarf: [
        "she's wearing his scarf. he's pretending he can't feel the cold. fair.",
        "he gave her his scarf. i lent him a feather. we're all involved now.",
        "she asked if the scarf suited her. he forgot the question."
    ],
    hisScarf: [
        "she knitted him a scarf. with those hands. let that sink in.",
        "she's looking at his scarf the way i look at a carrot.",
        "he said 'it's yours if you're cold'. she's been shivering ever since."
    ],
    tallerGirl: [
        "he wants to kiss her. could you roll him a little step?",
        "he asked if she liked shorter men. she bent down and told him.",
        "she can see the ferry from up there. he can see her. he's happy."
    ],
    tallerBoy: [
        "she said she liked tall guys. i saw you add that snowball.",
        "she asked him to bend down for a kiss. there's a structural issue.",
        "he keeps describing the view to her. very sweet. it's the same view."
    ],
    nose: [
        "go on, kiss. i've moved one of the noses out of the way.",
        "they asked me to take a picture together. i took a carrot.",
        "i needed a snack. they needed a little less nose between them.",
        "if either of you asks, the other one still thinks you're beautiful."
    ],
    bothGone: [
        "there. nothing in the way of that kiss now.",
        "i've eaten both their noses and they're still making eyes at each other.",
        "they're rubbing noses. well. they're trying. my fault."
    ]
};

function describePair({ balls, width }) {
    if (balls.length < 4) return null;
    const above = new Map(balls.filter(b => b.supportId).map(b => [b.supportId, b]));
    const bases = balls.filter(b => b.grounded && above.has(b.id));
    if (bases.length !== 2) return null;
    const [a, b] = bases;
    // Keep her and him consistent even if they swap sides.
    const [her, him] = bases.map(base => {
        let body = base;
        let head = above.get(body.id);
        while (above.has(head.id)) {
            body = head;
            head = above.get(body.id);
        }
        return { head, body, height: head.y + head.r - (base.y - base.r) };
    });
    const distance = Math.abs(a.x - b.x);
    const gap = distance - 1.42 * (her.body.r + him.body.r);
    const armLevel = Math.abs(her.body.y - him.body.y) < Math.max(her.body.r, him.body.r);
    const zone = gap <= 4 && armLevel ? 'touching'
        : distance >= width * .7 ? 'shores'
        : distance >= width * .45 ? 'far'
        : gap <= Math.max(40, Math.min(95, width * .12)) ? 'near' : 'apart';
    const missing = Number(!!her.head.carrotTaken) + Number(!!him.head.carrotTaken);
    const scarf = !!her.body.supportId !== !!him.body.supportId
        ? (her.body.supportId ? 'herScarf' : 'hisScarf') : null;
    const tall = her.height > 1.45 * him.height ? 'tallerGirl'
        : him.height > 1.45 * her.height ? 'tallerBoy' : null;
    return { id: a.id + ':' + b.id, zone, missing, scarf, tall };
}

export function createCoupleObserver(world) {
    const decks = new Map();
    const history = new Map();
    function pick(topic) {
        let deck = decks.get(topic);
        if (!deck?.length) {
            deck = [...lines[topic]];
            decks.set(topic, deck);
        }
        return deck.splice(Math.floor(Math.random() * deck.length), 1)[0];
    }
    return () => {
        const pair = describePair(world);
        if (!pair) return null;
        const { id, zone, missing, scarf, tall } = pair;
        const previous = history.get(id);
        const close = zone === 'near' || zone === 'touching';
        const distant = zone === 'far' || zone === 'shores';
        let topic = zone;
        if (missing > (previous?.missing ?? 0)) topic = missing === 2 ? 'bothGone' : 'nose';
        else if (previous?.distant && close) topic = 'closer';
        else if (previous?.close && distant) topic = 'farther';
        else if (previous?.zone === zone) {
            previous.missing = missing;
            return null;
        }
        else if (!previous && !distant && zone !== 'touching' && (scarf || tall) && Math.random() < .5) {
            topic = scarf && tall ? (Math.random() < .5 ? scarf : tall) : scarf || tall;
        }
        const seen = previous?.seen ?? new Set();
        history.set(id, { zone, missing, close, distant, seen });
        if (seen.has(topic)) return null;
        seen.add(topic);
        return {
            text: pick(topic),
            stillRelevant() {
                const current = describePair(world);
                return current?.id === id && current.zone === zone && current.missing === missing
                    && (topic !== scarf || current.scarf === topic) && (topic !== tall || current.tall === topic);
            }
        };
    };
}
