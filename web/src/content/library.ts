export const CONCEPTS: { term: string; text: string; chapter: number }[] = [
  { term: 'Dominant strategy', text: 'A move that pays more than any alternative no matter what the other player does. In the one-shot dilemma, defecting is dominant.', chapter: 1 },
  { term: 'Nash equilibrium', text: 'A set of choices where nobody can do better by changing only their own move. In the dilemma it is mutual defection, even though both players would prefer mutual cooperation.', chapter: 1 },
  { term: 'Pareto efficiency', text: 'An outcome is Pareto efficient if nobody can be made better off without someone being made worse off. Mutual cooperation is; mutual defection is not.', chapter: 1 },
  { term: 'Iterated game', text: 'The same game played again and again with the same partner. Future rounds give each player a reason to reward and punish, which changes everything.', chapter: 2 },
  { term: 'Shadow of the future', text: 'Axelrod\'s phrase for how much tomorrow matters compared to today. The longer the expected relationship, the more cooperation pays.', chapter: 2 },
  { term: 'Axelrod\'s four properties', text: 'Successful strategies were nice (never defect first), retaliating (punish defection), forgiving (return to cooperation) and clear (easy to read).', chapter: 3 },
  { term: 'Replicator dynamics', text: 'A model of evolution where a strategy\'s share grows in proportion to how well it scores against the current population. Success depends on who else is around.', chapter: 4 },
  { term: 'Evolutionarily stable strategy', text: 'A strategy that, once common, cannot be invaded by a small group of mutants playing something else (Maynard Smith & Price, 1973).', chapter: 4 },
  { term: 'Network reciprocity', text: 'When individuals interact mostly with neighbours, clusters of cooperators can protect each other and grow, even where cooperation would fail in a well-mixed crowd.', chapter: 5 },
  { term: 'Noise', text: 'Mistakes and misunderstandings: a move that comes out wrong. Noise punishes unforgiving strategies and rewards a measured amount of generosity.', chapter: 6 },
  { term: 'Zero-determinant strategies', text: 'A 2012 discovery: strategies that can unilaterally fix a linear relation between their own and their opponent\'s score. Extortionate versions win head-to-head but fail in evolving populations.', chapter: 7 },
];

export const READING: { title: string; who: string; note: string; url?: string }[] = [
  { title: 'The Evolution of Cooperation', who: 'Robert Axelrod, 1984 (book)', note: 'The classic. Tells the story of the tournaments, Tit for Tat, and the live-and-let-live system in the trenches of World War I. Start here.' },
  { title: 'The Evolution of Cooperation', who: 'Axelrod & Hamilton, Science 211 (1981)', note: 'The short paper that connected the tournaments to biology and evolution.' },
  { title: 'Prisoner\'s Dilemma', who: 'Stanford Encyclopedia of Philosophy', note: 'A rigorous, free, well-referenced overview of the dilemma and its variants.', url: 'https://plato.stanford.edu/entries/prisoner-dilemma/' },
  { title: 'Evolutionary Game Theory', who: 'Stanford Encyclopedia of Philosophy', note: 'Replicator dynamics, evolutionarily stable strategies and more, explained carefully.', url: 'https://plato.stanford.edu/entries/game-evolutionary/' },
  { title: 'Game Theory (ECON 159)', who: 'Ben Polak, Yale Open Courses', note: 'A full free university course on video, from dominance and Nash equilibrium onward.', url: 'https://oyc.yale.edu/economics/econ-159' },
  { title: 'Five rules for the evolution of cooperation', who: 'Martin Nowak, Science 314 (2006)', note: 'Kin selection, direct reciprocity, indirect reciprocity, network reciprocity and group selection in one framework.' },
  { title: 'Evolutionary games and spatial chaos', who: 'Nowak & May, Nature 359 (1992)', note: 'The grid model behind The Frontier: cooperators survive in clusters.' },
  { title: 'A strategy of win-stay, lose-shift that outperforms tit-for-tat', who: 'Nowak & Sigmund, Nature 364 (1993)', note: 'Why Pavlov can beat Tit for Tat when mistakes happen.' },
  { title: 'Iterated Prisoner\'s Dilemma contains strategies that dominate any evolutionary opponent', who: 'Press & Dyson, PNAS 109 (2012)', note: 'The surprising discovery of zero-determinant (extortion) strategies.' },
  { title: 'Reciprocal food sharing in the vampire bat', who: 'Gerald Wilkinson, Nature 308 (1984)', note: 'Real animals that share blood meals with roost-mates who shared with them.' },
  { title: 'The Axelrod Python library', who: 'Open source', note: 'Hundreds of strategies and tournament tools for running your own research.', url: 'https://axelrod.readthedocs.io/' },
  { title: 'What Game Theory Reveals About Life, The Universe, and Everything', who: 'Veritasium (video)', note: 'A visual tour of the same ideas, from the tournaments to evolution and noise.', url: 'https://www.youtube.com/results?search_query=veritasium+what+game+theory+reveals+about+life' },
];
