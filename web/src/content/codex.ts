export interface CodexEntry {
  tagline: string;
  how: string;
  vsYou: string;
  weakness: string;
  origin: string;
}

export const CODEX: Record<string, CodexEntry> = {
  'always-cooperate': {
    tagline: 'The saint. Trusts everyone, always.',
    how: 'Cooperates every single round, no matter what has happened. It has no memory and no defence.',
    vsYou: 'You can take 5 points from it every round by defecting, and it will never punish you. Many people find it hard to do, and that hesitation is itself interesting.',
    weakness: 'It feeds exploiters. In an evolving population it is what lets Always Defect boom before the reciprocators take over.',
    origin: 'A baseline used in almost every tournament since Axelrod (1980).',
  },
  'always-defect': {
    tagline: 'The rational egoist. Plays the Nash equilibrium every round.',
    how: 'Defects every round. In a single round this is the dominant strategy: whatever the other side does, defecting pays more.',
    vsYou: 'The best you can do is defect back and take 1 point a round. Each time you cooperate, you hand it 5 points and get nothing.',
    weakness: 'It does well only while there are naive cooperators to exploit. Among reciprocators it is stuck at 1 point a round while they earn 3 with each other, so it loses the long game.',
    origin: 'The textbook prediction of classical game theory for the one-shot dilemma.',
  },
  'tit-for-tat': {
    tagline: 'Cooperate first, then do whatever you did last round.',
    how: 'Opens with cooperation. After that it copies your previous move: cooperation is rewarded right away, and so is betrayal.',
    vsYou: 'It never beats you in a single match: at best it ties. It wins tournaments by getting high scores with everyone else, not by beating you. Defect once and it hits back once, then forgives the moment you cooperate.',
    weakness: 'Noise. One accidental defection starts an echo of alternating revenge between two Tit for Tats that it cannot break on its own.',
    origin: 'Submitted by Anatol Rapoport. It won both of Robert Axelrod\'s computer tournaments (1980) despite being one of the simplest entries.',
  },
  'tit-for-two-tats': {
    tagline: 'Only punishes a pattern, never a single slip.',
    how: 'Cooperates unless you defected in each of the last two rounds. One defection on its own is forgiven.',
    vsYou: 'You can defect every other round and it will never react. That is how Tester and Joss-like strategies exploit it.',
    weakness: 'Too forgiving against sneaky opponents who defect in a careful rhythm.',
    origin: 'Axelrod sent it out as a sample program before his first tournament. Nobody submitted it, yet it would have won.',
  },
  'grim-trigger': {
    tagline: 'One betrayal and the friendship is over forever.',
    how: 'Cooperates until you defect once. From then on it defects every round for the rest of the game.',
    vsYou: 'As long as you never defect, it is a perfect partner. Test it once and you lose its cooperation for good, which makes probing it very expensive.',
    weakness: 'It cannot recover from mistakes. In a noisy world, one accident turns every relationship into permanent war.',
    origin: 'Known as "Friedman" in Axelrod\'s first tournament, after the economist James Friedman, who studied it in 1971.',
  },
  pavlov: {
    tagline: 'Win-stay, lose-shift.',
    how: 'If last round went well (you both made the same move), it repeats cooperation; if it went badly (you moved differently), it switches to defection. Concretely: it cooperates when both players made the same move last round.',
    vsYou: 'After a mutual defection it tries cooperating again, so it can repair broken relationships. But if you always defect, it alternates and gets exploited every other round.',
    weakness: 'Always Defect exploits it half the time, and it is harder to read than Tit for Tat.',
    origin: 'Studied by Kraines & Kraines (1989) and made famous by Nowak & Sigmund (1993), who showed it can beat Tit for Tat when mistakes happen.',
  },
  'generous-tit-for-tat': {
    tagline: 'Tit for Tat that forgives a third of all defections.',
    how: 'Like Tit for Tat, but after you defect it still cooperates with probability 1/3. That number is not a guess: it is the largest forgiveness that the payoffs allow without making exploitation profitable.',
    vsYou: 'Occasional defections cost you little, because it often forgives. Constant defection does not pay: two thirds of the time it hits back.',
    weakness: 'A little more exploitable than Tit for Tat against pure defectors, in exchange for recovering from misunderstandings.',
    origin: 'Nowak & Sigmund (1992), "Tit for tat in heterogeneous populations", Nature.',
  },
  joss: {
    tagline: 'Tit for Tat with a secret: it cheats 10% of the time.',
    how: 'Behaves like Tit for Tat, but when it would cooperate it defects instead one time in ten.',
    vsYou: 'It looks friendly, then suddenly betrays you. If you are a Tit for Tat, its sneaky defection sets off a feud that drags both your scores down.',
    weakness: 'Being "too clever" backfires: its tricks start feuds with reciprocators, and it placed poorly in Axelrod\'s tournament.',
    origin: 'Submitted by Johann Joss to Axelrod\'s first tournament.',
  },
  random: {
    tagline: 'Flips a coin every round.',
    how: 'Cooperates with probability 1/2, ignoring everything that has happened.',
    vsYou: 'Nothing you do changes its behaviour, so the best reply is simply to defect. Your choices cannot build trust with it.',
    weakness: 'It cannot be reasoned with, so nobody cooperates with it and it scores poorly.',
    origin: 'Axelrod included it in his tournament as a control.',
  },
  'suspicious-tit-for-tat': {
    tagline: 'Tit for Tat that starts with a defection.',
    how: 'Opens by defecting to test you, then copies your previous move like Tit for Tat.',
    vsYou: 'If you are a Tit for Tat, its opening defection triggers an endless alternation of revenge. Forgive it once and it settles into cooperation.',
    weakness: 'Not being nice costs it dearly against reciprocators: two suspicious players never start cooperating at all.',
    origin: 'A standard variant used to show why being "nice" (never defecting first) matters.',
  },
  tester: {
    tagline: 'Probes you first, then exploits you if you do not fight back.',
    how: 'Defects on the first move. If you ever retaliate, it apologises and plays Tit for Tat. If you never retaliate, it defects every other round forever.',
    vsYou: 'Punish its first defection and it becomes a decent partner. Turn the other cheek and it will farm you.',
    weakness: 'Its opening probe costs it trust with reciprocators, and it gets nothing from strict retaliators like Grim Trigger.',
    origin: 'A strategy from Axelrod\'s second tournament (1980), designed to find and exploit forgiving opponents.',
  },
};

export const TRAIT_TEXT: Record<string, string> = {
  nice: 'Nice: never the first to defect',
  retaliating: 'Retaliating: punishes defection',
  forgiving: 'Forgiving: goes back to cooperating',
  clear: 'Clear: easy to read',
};
