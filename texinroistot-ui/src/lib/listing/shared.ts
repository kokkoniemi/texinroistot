export type Author = {
	hash?: string;
	firstName: string;
	lastName: string;
	details?: string | null;
};

export type Publication = {
	type: string;
	year: number;
	issue: string;
};

export type StoryPublication = {
	title: string;
	isRepublication?: boolean;
	in?: Publication;
};

export type StoryBase = {
	orderNumber: number;
	writtenBy?: Author[] | null;
	drawnBy?: Author[] | null;
	translatedBy?: Author[] | null;
	publications?: StoryPublication[] | null;
	// A story without named villains: why ("Tarinassa ei ollut yhtään
	// roistoa"), shown in place of the button to its villain list.
	noVillains?: string;
};

export type Meta = {
	total: number;
	page: number;
	pageSize: number;
	totalPages: number;
	// Initial letters available for letter paging; empty for non-alphabetical sorts.
	letters?: string[];
	// Years available for year paging in date sorts; empty otherwise.
	years?: number[];
	// After a letter jump: 0-based index of the letter's first item on the page.
	letterIndex?: number | null;
};

// Scrolls the item at index (a child of list) to the top of the view; used
// after a letter or year jump so its first item starts the visible list. When
// the item is near the end of the page, space is added below the list so it
// can still reach the top; the space is removed on the next call.
export function scrollToListItem(list: HTMLElement | undefined, index?: number | null): void {
	if (!list) return;
	list.style.paddingBottom = '';
	if (index === null || index === undefined) return;
	const item = list.children[index];
	if (!item) return;

	const itemTop = item.getBoundingClientRect().top + window.scrollY;
	const missing = itemTop + window.innerHeight - document.documentElement.scrollHeight;
	if (missing > 0) list.style.paddingBottom = `${Math.ceil(missing)}px`;
	item.scrollIntoView({ block: 'start' });
}

export type PaginationToken = number | 'ellipsis';

type BaseSeriesIssue = {
	year: number;
	issue: string;
	issueNumber: number;
};

type PublicationOrderKey = {
	year: number;
	issueNumber: number;
	issue: string;
	index: number;
};

export function joinValues(values?: string[] | null, fallback = '-', separator = ', '): string {
	if (!values || values.length === 0) return fallback;
	return values.filter(Boolean).join(separator);
}

export function hasValues(values?: string[] | null): boolean {
	return Boolean(values && values.some((value) => Boolean(value)));
}

export type StoryTitleSegment = {
	text: string;
	isAnnotation: boolean;
};

const storyTitleAnnotationPattern = /\(\d+\.(?:\s*[–-]\s*\d+\.)?\s*p\)|;/g;

export type TextSegment = {
	text: string;
	italic: boolean;
};

// Splits text with the importer's <i>…</i> italic markup (used in Rooli and
// Kohtalo) into plain and italic segments. Nothing else is treated as markup.
export function italicSegments(text: string): TextSegment[] {
	const segments: TextSegment[] = [];
	const pattern = /<i>(.*?)<\/i>/g;
	let lastIndex = 0;
	for (const match of text.matchAll(pattern)) {
		const index = match.index ?? 0;
		if (index > lastIndex) segments.push({ text: text.slice(lastIndex, index), italic: false });
		if (match[1]) segments.push({ text: match[1], italic: true });
		lastIndex = index + match[0].length;
	}
	if (lastIndex < text.length) segments.push({ text: text.slice(lastIndex), italic: false });
	return segments;
}

const storyTitlePartNotePattern = /\s*\(\d+\.(?:\s*[–-]\s*\d+\.)?\s*p\)/g;

// The title of the story's first Finnish edition without part notes, e.g.
// "Taistelu erämaassa" instead of "Taistelu erämaassa (1. – 2. p); ...".
export function firstEditionTitle(publications?: StoryPublication[] | null): string {
	const [firstTitle] = nonItalianTitlesByFirstPublication(publications);
	return (firstTitle ?? '').replace(storyTitlePartNotePattern, '').trim();
}

// Splits a story title into text and annotations (part notes such as "(1. p)"
// or "(1. – 2. p)", and the ";" between titles), so the annotations can be
// styled separately from the title text.
export function storyTitleSegments(title: string): StoryTitleSegment[] {
	const segments: StoryTitleSegment[] = [];
	let lastIndex = 0;
	for (const match of title.matchAll(storyTitleAnnotationPattern)) {
		const index = match.index ?? 0;
		if (index > lastIndex) {
			segments.push({ text: title.slice(lastIndex, index), isAnnotation: false });
		}
		segments.push({ text: match[0], isAnnotation: true });
		lastIndex = index + match[0].length;
	}
	if (lastIndex < title.length) {
		segments.push({ text: title.slice(lastIndex), isAnnotation: false });
	}
	return segments;
}

export function publicationItem(publication: StoryPublication): string {
	const pub = publication.in;
	if (!pub) return publication.title;

	if (pub.year && pub.issue) return `${pub.issue}/${pub.year}`;
	if (pub.issue) return pub.issue;
	if (pub.year) return `${pub.year}`;
	return publication.title;
}

function publicationOrderKey(publication: StoryPublication, index: number): PublicationOrderKey {
	const year = publication.in?.year ?? 0;
	const issue = (publication.in?.issue ?? '').trim();
	const parsedIssueNumber = Number.parseInt(issue.replace(/[^0-9]/g, ''), 10);
	return {
		year: year > 0 ? year : Number.MAX_SAFE_INTEGER,
		issueNumber: Number.isNaN(parsedIssueNumber) ? Number.MAX_SAFE_INTEGER : parsedIssueNumber,
		issue,
		index
	};
}

function comparePublicationOrderKey(a: PublicationOrderKey, b: PublicationOrderKey): number {
	if (a.year !== b.year) return a.year - b.year;
	if (a.issueNumber !== b.issueNumber) return a.issueNumber - b.issueNumber;
	const issueCompare = a.issue.localeCompare(b.issue);
	if (issueCompare !== 0) return issueCompare;
	return a.index - b.index;
}

export function nonItalianTitlesByFirstPublication(
	publications?: StoryPublication[] | null
): string[] {
	const earliestByTitle = new Map<string, { title: string; key: PublicationOrderKey }>();

	for (const [index, publication] of (publications ?? []).entries()) {
		if (publication.in?.type?.startsWith('italia_')) continue;

		const title = publication.title.trim();
		if (!title) continue;

		const key = publicationOrderKey(publication, index);
		const existing = earliestByTitle.get(title);
		if (!existing || comparePublicationOrderKey(key, existing.key) < 0) {
			earliestByTitle.set(title, { title, key });
		}
	}

	const titles = [...earliestByTitle.values()]
		.sort((a, b) => {
			const order = comparePublicationOrderKey(a.key, b.key);
			if (order !== 0) return order;
			return a.title.localeCompare(b.title);
		})
		.map((entry) => entry.title);

	// When every title has a part note, order by the first part number
	// ("(1. p)", "(2. – 3. p)", ...) instead of publication date.
	const partNumbers = titles.map(firstPartNumber);
	if (titles.length > 1 && partNumbers.every((part) => part !== null)) {
		return titles
			.map((title, index) => ({ title, part: partNumbers[index] as number }))
			.sort((a, b) => a.part - b.part)
			.map((entry) => entry.title);
	}
	return titles;
}

function firstPartNumber(title: string): number | null {
	const match = title.match(/\((\d+)\.(?:\s*[–-]\s*\d+\.)?\s*p\)/);
	return match ? Number(match[1]) : null;
}

// The part range of a part note such as "1. p" or "2. – 3. p".
function partRange(text: string): [number, number] | null {
	const match = text.match(/(\d+)\.(?:\s*[–-]\s*(\d+)\.)?\s*p\b/);
	if (!match) return null;
	const from = Number(match[1]);
	return [from, match[2] ? Number(match[2]) : from];
}

// The story's titles for the parts the translator translated, from the
// translator's part note, e.g. "Taistelu erämaassa (1. – 2. p)" for a "1. – 2. p"
// translator. Titles without part notes get the translator's note appended.
// Without a translator note (or a matching title) all titles are returned.
export function translatedPartTitles(
	story: Pick<StoryBase, 'publications' | 'translatedBy'>,
	translatorHash: string
): string[] {
	const titles = nonItalianTitlesByFirstPublication(story.publications);
	const translatorDetails = (story.translatedBy ?? [])
		.filter((author) => (author.hash ?? '').trim() === translatorHash)
		.map((author) => (author.details ?? '').trim());
	const ranges = translatorDetails
		.map(partRange)
		.filter((range): range is [number, number] => range !== null);
	if (ranges.length === 0) return titles;

	// Titles without part notes (e.g. "Nogalesista etelään"): add the
	// translator's note instead, e.g. "Nogalesista etelään (1. p)".
	if (titles.every((title) => partRange(title) === null)) {
		const note = translatorDetails.filter((details) => partRange(details) !== null).join(', ');
		return titles.map((title) => `${title} (${note})`);
	}

	const matching = titles.filter((title) => {
		const range = partRange(title);
		return range !== null && ranges.some(([from, to]) => range[0] <= to && range[1] >= from);
	});
	return matching.length > 0 ? matching : titles;
}

function parseBaseSeriesIssue(publication: StoryPublication): BaseSeriesIssue | null {
	const issue = (publication.in?.issue ?? '').trim();
	const year = publication.in?.year ?? 0;
	if (!issue || year <= 0) return null;

	const issueNumber = Number.parseInt(issue.replace(/[^0-9]/g, ''), 10);
	if (Number.isNaN(issueNumber)) return null;

	return { year, issue, issueNumber };
}

// Issues per year in the Finnish base series; keep in sync with
// getPublishedAnnualCount in texinroistot-server/internal/importer/publications.go.
function baseSeriesAnnualCount(year: number): number | null {
	if (year === 1953) return 25;
	if (year >= 1954 && year <= 1964) return 26;
	if (year === 1965) return 27;
	if (year >= 1971 && year <= 1978) return 12;
	if (year === 1979) return 13;
	if (year >= 1980) return 16;
	return null;
}

// No base series issues were published in 1966–1970.
function nextBaseSeriesYear(year: number): number {
	return year === 1965 ? 1971 : year + 1;
}

function isNextBaseSeriesIssue(previous: BaseSeriesIssue, current: BaseSeriesIssue): boolean {
	if (current.year === previous.year) {
		return current.issueNumber === previous.issueNumber + 1;
	}
	return (
		current.year === nextBaseSeriesYear(previous.year) &&
		current.issueNumber === 1 &&
		previous.issueNumber === baseSeriesAnnualCount(previous.year)
	);
}

function formatBaseSeriesRange(start: BaseSeriesIssue, end: BaseSeriesIssue): string {
	if (start.year === end.year && start.issueNumber === end.issueNumber) {
		return `${start.issue}/${start.year}`;
	}
	return `${start.issue}/${start.year}–${end.issue}/${end.year}`;
}

function baseSeriesSummary(publications: StoryPublication[]): string {
	const parsedIssues: BaseSeriesIssue[] = [];
	const fallbackItems: string[] = [];

	for (const publication of publications) {
		const parsed = parseBaseSeriesIssue(publication);
		if (parsed) {
			parsedIssues.push(parsed);
			continue;
		}
		const item = publicationItem(publication).trim();
		if (item) fallbackItems.push(item);
	}

	const dedupedParsed = new Map<string, BaseSeriesIssue>();
	for (const issue of parsedIssues) {
		const key = `${issue.year}:${issue.issueNumber}`;
		if (!dedupedParsed.has(key)) dedupedParsed.set(key, issue);
	}
	const orderedIssues = [...dedupedParsed.values()].sort((a, b) => {
		if (a.year !== b.year) return a.year - b.year;
		if (a.issueNumber !== b.issueNumber) return a.issueNumber - b.issueNumber;
		return a.issue.localeCompare(b.issue);
	});

	const ranges: string[] = [];
	if (orderedIssues.length > 0) {
		let start = orderedIssues[0];
		let previous = orderedIssues[0];

		for (let i = 1; i < orderedIssues.length; i++) {
			const current = orderedIssues[i];
			if (isNextBaseSeriesIssue(previous, current)) {
				previous = current;
				continue;
			}
			ranges.push(formatBaseSeriesRange(start, previous));
			start = current;
			previous = current;
		}

		ranges.push(formatBaseSeriesRange(start, previous));
	}

	const uniqueFallbackItems = fallbackItems.filter(
		(item, index, values) => values.indexOf(item) === index
	);
	const items = [...ranges, ...uniqueFallbackItems];
	return items.join(', ');
}

// A special publication's year, from its year or its issue text
// ("Erikoisjulkaisu: Tilaajalahja (2002)"); unknown years last.
function specialPublicationYear(publication: StoryPublication): number {
	const year = publication.in?.year || Number(publication.in?.issue?.match(/\((\d{4})\)/)?.[1]);
	return year || 9999;
}

// The first number in a special publication's issue text ("Kronikka 12-13").
function specialPublicationNumber(publication: StoryPublication): number {
	return Number(publication.in?.issue?.match(/\d+/)?.[0] ?? 0);
}

export function publicationSummaryFromPublications(
	publications?: StoryPublication[] | null,
	emptyText = '-'
): string {
	const sectionLabels: Record<string, string> = {
		kronikka: 'Kronikka (näk. p.)',
		kirjasto: 'Kirjasto'
	};

	// Base series re-publications (UVuosi/Ualkaen/Upäättyen) are listed after
	// special publications instead of next to the original base series issues.
	const republicationGroup = 'perus_uusinta';

	const groups: Record<string, StoryPublication[]> = {};
	for (const publication of publications ?? []) {
		const pType = publication.in?.type ?? 'muu_erikois';
		const group = pType === 'perus' && publication.isRepublication ? republicationGroup : pType;
		if (!groups[group]) groups[group] = [];
		groups[group].push(publication);
	}

	// Finnish publications only; Italian ones (italia_*) are shown separately as
	// the Italian original publication.
	const order = [
		'perus',
		'kronikka',
		'suur',
		'maxi',
		'muu_erikois',
		republicationGroup,
		'kirjasto'
	];
	const parts = order.flatMap((type) => {
		const groupedPublications = groups[type] ?? [];
		if (groupedPublications.length === 0) return [];

		const items =
			type === 'perus' || type === republicationGroup
				? baseSeriesSummary(groupedPublications)
				: [...groupedPublications]
						// the oldest first, e.g. "Tilaajalahja (2002)" before "Kuuma
						// iltapäivä (2007)", whatever order the database gives them in
						.sort(
							(a, b) =>
								specialPublicationYear(a) - specialPublicationYear(b) ||
								specialPublicationNumber(a) - specialPublicationNumber(b)
						)
						.map((publication) => publicationItem(publication).trim())
						.filter((item, index, values) => Boolean(item) && values.indexOf(item) === index)
						.join(', ');

		if (!items) return [];
		const sectionLabel = sectionLabels[type];
		return [sectionLabel ? `${sectionLabel} ${items}` : items];
	});

	return parts.length > 0 ? parts.join('; ') : emptyText;
}

export function paginationTokens(currentPage: number, totalPages: number): PaginationToken[] {
	if (totalPages <= 0) return [];

	const visiblePages = new Set<number>([1, totalPages]);
	for (let page = currentPage - 1; page <= currentPage + 1; page++) {
		if (page >= 1 && page <= totalPages) visiblePages.add(page);
	}
	if (currentPage <= 3) {
		visiblePages.add(2);
		visiblePages.add(3);
	}
	if (currentPage >= totalPages - 2) {
		visiblePages.add(totalPages - 1);
		visiblePages.add(totalPages - 2);
	}

	const orderedPages = [...visiblePages]
		.filter((page) => page >= 1 && page <= totalPages)
		.sort((a, b) => a - b);
	const tokens: PaginationToken[] = [];
	let previousPage = 0;
	for (const page of orderedPages) {
		if (previousPage > 0 && page - previousPage > 1) {
			tokens.push('ellipsis');
		}
		tokens.push(page);
		previousPage = page;
	}
	return tokens;
}

export type ItalianOriginalPublication = {
	title: string;
	details: string;
};

export function italianOriginalPublication(story: StoryBase): ItalianOriginalPublication | null {
	const italianPublications = (story.publications ?? []).filter((publication) =>
		publication.in?.type?.startsWith('italia_')
	);
	if (italianPublications.length === 0) return null;

	const titles = italianPublications
		.map((publication) => publication.title.trim())
		.filter((title, index, values) => Boolean(title) && values.indexOf(title) === index);
	const titlePart = titles.join('; ');

	const issues = italianPublications
		.filter((publication) => publication.in?.type === 'italia_perus')
		.map((publication) => {
			const issue = (publication.in?.issue ?? '').trim();
			const year = publication.in?.year ?? 0;
			const sortIssue = Number.parseInt(issue.replace(/\D/g, ''), 10);
			return {
				issue,
				year,
				sortIssue: Number.isNaN(sortIssue) ? Number.MAX_SAFE_INTEGER : sortIssue
			};
		})
		.filter((entry) => entry.issue && entry.year > 0)
		.filter(
			(entry, index, values) =>
				values.findIndex((other) => other.issue === entry.issue && other.year === entry.year) ===
				index
		)
		.sort((a, b) => {
			if (a.year !== b.year) return a.year - b.year;
			if (a.sortIssue !== b.sortIssue) return a.sortIssue - b.sortIssue;
			return a.issue.localeCompare(b.issue);
		});

	// Italian base series issue numbers form one continuous series, so the year
	// is shown once after the issues. The series is named like the specials:
	// "Tex 1 (1948)", "Tex 25-27 (1949-1950)".
	let issuePart = '';
	if (issues.length === 1) {
		issuePart = `Tex ${issues[0].issue} (${issues[0].year})`;
	} else if (issues.length > 1) {
		const first = issues[0];
		const last = issues[issues.length - 1];
		const yearPart = first.year === last.year ? `${first.year}` : `${first.year}-${last.year}`;
		issuePart = `Tex ${first.issue}-${last.issue} (${yearPart})`;
	}

	// Italian special publications (Maxi Tex, Texone, Color Tex, ...): the issue
	// text already names the series, so only the year is added, e.g.
	// "Maxi Tex 16 (2013)".
	const specialIssues = italianPublications
		.filter((publication) => publication.in?.type !== 'italia_perus')
		.map((publication) => {
			const issue = (publication.in?.issue ?? '').trim();
			const year = publication.in?.year ?? 0;
			if (!issue) return publicationItem(publication).trim();
			return year > 0 ? `${issue} (${year})` : issue;
		})
		.filter((item, index, values) => Boolean(item) && values.indexOf(item) === index);

	let details = [issuePart, ...specialIssues].filter(Boolean).join('; ');
	if (story.orderNumber > 0) {
		const storyNumberPart = `tarina nro ${story.orderNumber}`;
		details = details ? `${details}, ${storyNumberPart}` : storyNumberPart;
	}

	if (!titlePart && !details) return null;
	return { title: titlePart, details };
}

export function storyVillainForStory<T extends { story?: { hash?: string | null } | null }>(
	villain: { as?: T[] | null },
	storyHash: string
): T | null {
	const appearances = villain.as ?? [];
	const matchingStory = appearances.find(
		(appearance) => (appearance.story?.hash ?? '').trim() === storyHash
	);
	if (matchingStory) return matchingStory;
	return appearances.length > 0 ? appearances[0] : null;
}

type VillainForTitle = {
	ranks?: string[] | null;
	firstNames?: string[] | null;
	lastName?: string | null;
	as?: Array<{
		nicknames?: string[] | null;
		otherNames?: string[] | null;
		codeNames?: string[] | null;
		roles?: string[] | null;
		destiny?: string[] | null;
		story?: { hash?: string | null } | null;
	}> | null;
};

// A villain with no other name than code names is headed by them (with the
// rank), shown in italics as on the Roistot page; null when the villain has
// another name for the heading.
export function storyVillainCodeNameTitle(
	villain: VillainForTitle,
	storyHash: string
): { rank: string; codeNames: string[] } | null {
	const realName =
		`${joinValues(villain.firstNames, '').trim()} ${(villain.lastName ?? '').trim()}`.trim();
	const appearance = storyVillainForStory(villain, storyHash);
	const hasAny = (values?: string[] | null) => (values ?? []).some((v) => v.trim());
	if (realName || hasAny(appearance?.otherNames) || hasAny(appearance?.nicknames)) return null;
	const codeNames = (appearance?.codeNames ?? [])
		.map((v) => v.trim())
		.filter((v, i, arr) => Boolean(v) && arr.indexOf(v) === i);
	if (codeNames.length === 0) return null;
	return { rank: joinValues(villain.ranks, '').trim(), codeNames };
}

// A story without named villains has a row of its own whose role explains it
// ("Tarinassa ei ollut yhtään roistoa"): no names at all. Its text is shown in
// the story's villain list instead of a villain card.
export function isNamelessVillain(villain: VillainForTitle, storyHash: string): boolean {
	const appearance = storyVillainForStory(villain, storyHash);
	const hasAny = (values?: string[] | null) => (values ?? []).some((value) => value.trim());
	return (
		!hasAny(villain.firstNames) &&
		!(villain.lastName ?? '').trim() &&
		!hasAny(villain.ranks) &&
		!hasAny(appearance?.nicknames) &&
		!hasAny(appearance?.otherNames) &&
		!hasAny(appearance?.codeNames)
	);
}

export function storyVillainTitle(villain: VillainForTitle, storyHash: string): string {
	const firstNames = joinValues(villain.firstNames, '').trim();
	const lastName = (villain.lastName ?? '').trim();
	const realName = `${firstNames} ${lastName}`.trim();

	const appearance = storyVillainForStory(villain, storyHash);
	const uniqueTrimmed = (values?: string[] | null) =>
		(values ?? []).map((v) => v.trim()).filter((v, i, arr) => Boolean(v) && arr.indexOf(v) === i);
	const otherNames = uniqueTrimmed(appearance?.otherNames);
	const nicknames = uniqueTrimmed(appearance?.nicknames);
	const codeNames = uniqueTrimmed(appearance?.codeNames);
	const quotedNicknames = nicknames.map((n) => `"${n}"`);

	// The rank goes in front of the name, e.g. "Don Esteban de Queretaro".
	const rank = joinValues(villain.ranks, '').trim();
	const withRank = (name: string) => (rank ? `${rank} ${name}` : name);

	// Real name first, then other names (Excel column D), then nicknames (column E).
	const names = [realName, ...otherNames, ...quotedNicknames].filter(Boolean);
	if (names.length > 0) return [withRank(names[0]), ...names.slice(1)].join(', ');
	if (codeNames.length > 0) return withRank(codeNames.join('; '));
	if (rank) return rank;
	return 'Nimetön roisto';
}

// A villain that a role or destiny text can mention: key identifies the villain
// (its hash), names are the names it can be mentioned by, firstNames those of
// them that are a first name alone (with or without a rank) and lastNames the
// villain's last names (spellings).
export type MentionTarget = {
	key: string;
	names: string[];
	firstNames?: string[];
	lastNames?: string[];
	// the villain's own role and destiny texts in the story
	texts?: string[];
	// the villain has a rank ("Kapteeni Tom")
	ranked?: boolean;
	// the villain is a boss or leader by their role ("koplan pomo")
	boss?: boolean;
	// the villain leads in some way, also as a deputy ("varapomo")
	leader?: boolean;
};
export type MentionSegment = TextSegment & { mention?: string };

const MIN_MENTION_NAME_LENGTH = 3;

// The names a villain can be mentioned by in a story: each first name with the
// last name, the last name alone, and the story's nicknames, other names and
// code names. A quoted part of a first name (Raymond "Ray") is a first name of
// its own too.
export function villainMentionNames(villain: VillainForTitle, storyHash: string): string[] {
	return mentionNames(villain, storyHash).names;
}

function mentionNames(
	villain: VillainForTitle,
	storyHash: string
): { names: string[]; firstNames: string[]; lastNames: string[] } {
	const appearance = storyVillainForStory(villain, storyHash);
	const trimmed = (values?: string[] | null) =>
		(values ?? []).map((value) => value.replace(/<\/?i>/g, '').trim()).filter(Boolean);
	// "Mickey (Miky)" and "Quantrill (Quantrell)" can be mentioned by either spelling.
	const spellings = (name: string): string[] => {
		const match = name.match(/^(.*?)\s*\(([^)]*)\)\s*$/);
		if (!match) return [name];
		return [match[1], ...match[2].split(',')].map((part) => part.trim()).filter(Boolean);
	};
	// Raymond "Ray": both the name and the quoted short form ("Ray Clemmons").
	const firstNames = trimmed(villain.firstNames)
		.flatMap((name) => [
			name
				.replace(/"[^"]*"/g, '')
				.replace(/\s+/g, ' ')
				.trim(),
			...[...name.matchAll(/"([^"]*)"/g)].map((quoted) => quoted[1].trim())
		])
		.filter(Boolean)
		.flatMap(spellings);
	// a long surname is often shortened to its part before "de" and the like:
	// "Ibanezin" is Don Cesare Ibanez de Villa Hermosa
	const lastNames = spellings((villain.lastName ?? '').trim())
		.filter(Boolean)
		.flatMap((name) => {
			const short = name.match(/^(\S.*?)\s+(?:de|del|della|di|da|von|van|y)\s+\S/u)?.[1];
			return short ? [name, short] : [name];
		});
	// The rank is part of the name in a text: "Don Felipen", "Kapteeni Garridon";
	// it may also be written in lower case ("don Felipen").
	const ranks = trimmed(villain.ranks).flatMap((rank) => {
		const lower = rank.charAt(0).toLowerCase() + rank.slice(1);
		return lower === rank ? [rank] : [rank, lower];
	});

	const names = new Set<string>();
	const firstNamesAlone = new Set<string>();
	const withRanks = (name: string) => [name, ...ranks.map((rank) => `${rank} ${name}`)];
	for (const firstName of firstNames) {
		for (const lastName of lastNames) {
			for (const name of withRanks(`${firstName} ${lastName}`)) names.add(name);
		}
		// The first name alone, also with a rank ("Don Felipen" for Don Felipe
		// Fuente Madariaga y Castillo). mentionSegments links it only when no
		// other villain of the story has the same name, and not when a surname
		// follows it (someone else of that first name).
		for (const name of withRanks(firstName)) {
			names.add(name);
			firstNamesAlone.add(name);
		}
	}
	for (const lastName of lastNames) {
		for (const name of withRanks(lastName)) {
			names.add(name);
			// a last name that is also the villain's first name is not one alone
			firstNamesAlone.delete(name);
		}
	}
	for (const name of [
		...trimmed(appearance?.nicknames),
		...trimmed(appearance?.otherNames),
		...trimmed(appearance?.codeNames)
	]) {
		// with the rank too: "poppamies Nanan"
		for (const ranked of withRanks(name)) {
			names.add(ranked);
			firstNamesAlone.delete(ranked);
		}
	}
	// a nickname with the last name is a full name of its own: "Big Ben
	// Berriesin" (Big Ben, Ben Berries)
	for (const nickname of trimmed(appearance?.nicknames)) {
		for (const lastName of lastNames) names.add(`${nickname} ${lastName}`);
	}
	// a villain known only by a title is named by it ("Mambon käskystä"),
	// capitalised as in the data
	if (names.size === 0) {
		for (const rank of trimmed(villain.ranks)) names.add(rank);
	}
	const long = (name: string) => name.length >= MIN_MENTION_NAME_LENGTH;
	return {
		names: [...names].filter(long),
		firstNames: [...firstNamesAlone].filter((name) => long(name) && names.has(name)),
		lastNames
	};
}

// The same list for the same villains: worked out once per story's villain
// list, so the cards already showing it keep the same targets (and do not work
// out their links again) when another story's villains arrive.
const mentionTargetCache = new WeakMap<object, Map<string, MentionTarget[]>>();

export function storyMentionTargets(
	villains: Array<VillainForTitle & { hash: string }>,
	storyHash: string
): MentionTarget[] {
	let byStory = mentionTargetCache.get(villains);
	if (!byStory) {
		byStory = new Map();
		mentionTargetCache.set(villains, byStory);
	}
	let targets = byStory.get(storyHash);
	if (!targets) {
		targets = buildMentionTargets(villains, storyHash);
		byStory.set(storyHash, targets);
	}
	return targets;
}

function buildMentionTargets(
	villains: Array<VillainForTitle & { hash: string }>,
	storyHash: string
): MentionTarget[] {
	return villains.map((villain) => {
		const { names, firstNames, lastNames } = mentionNames(villain, storyHash);
		const appearance = storyVillainForStory(villain, storyHash);
		const texts = [...(appearance?.roles ?? []), ...(appearance?.destiny ?? [])].map((text) =>
			text.replace(/<\/?i>/g, '')
		);
		const ranked = (villain.ranks ?? []).some((rank) => rank.trim() !== '');
		const boss = (appearance?.roles ?? []).some((role) =>
			/(?:^|[^\p{L}])(?:pomo|johtaja)/iu.test(role.replace(/<\/?i>/g, ''))
		);
		const leader = (appearance?.roles ?? []).some((role) => /pomo|johtaja/iu.test(role));
		return { key: villain.hash, names, firstNames, lastNames, texts, ranked, boss, leader };
	});
}

// The heroes, often named right after a villain ("Trevorin Texille").
const HEROES = ['tex', 'kit', 'carson', 'tiger', 'willer'];

// Words of kinship ("Jimin veli", "veljensä Jimin", "isä-Hardwoodin"), as
// word beginnings so that their inflected forms count too.
// Articles and the like written before a name or a place: no first names.
const NAME_PARTICLES = new Set(['el', 'la', 'los', 'las', 'le', 'the', 'fort', 'san', 'santa']);

// A Finnish word rather than a (foreign) first name: with ä or ö, or ending
// like a Finnish verb, numeral, adjective or plural ("Kuoli", "Joutui",
// "Yksi", "Mainitaan", "Entinen", "Roistot"), in a case ending of place or
// with a possessive suffix ("Kaverinsa").
function looksFinnish(word: string): boolean {
	return (
		/[äöå]/u.test(word) ||
		/(?:i|aan|iin|nen|ssa|sta|lla|lta|lle|ksi|nsa|[eiouy]t)$/u.test(word) ||
		['koko', 'eräs', 'vanha', 'vanhan', 'nuori', 'nuoren', 'dakotat'].includes(word)
	);
}

// A group of siblings or cousins, or a family, right after a name, also in a
// compound ("veljekset", "rosvoveljesten", "veljessarjan", "sisaruksia",
// "serkuksena", "rikollisperheen", "suvun"; not "sukulainen", one relative).
const SIBLING_GROUP =
	/^\s+\p{L}*(veljeks|veljess|veljest|sisaruks|sisarust|serkuks|serkus|perhe|suvu|suku(?!lai)|klaani)/iu;

// A business named by a surname, whose owner need not be the villain:
// "Morganin teatterin jäsen" (John Morgan's theatre, not Eva Morgan).
const BUSINESS = /^\s+(teatter|sirku)/iu;

const KINSHIP = [
	'veli',
	'velje',
	'sisko',
	'sisar',
	'äiti',
	'äidi',
	'isä',
	'poika',
	'poja',
	'poji',
	'tytär',
	'tyttär',
	'setä',
	'sedä',
	'serkku',
	'serku',
	'eno',
	'täti',
	'tädi',
	'vaimo',
	'puoliso',
	'lanko',
	'lango',
	'käly',
	'appi',
	'appe',
	'anoppi',
	'isoisä',
	'isoäiti',
	'sukulai',
	'kaksos'
];

// Titles written before a name ("Kapteeni Garridon", "Sheriffi Jarvisin"):
// a surname after one of these is still the villain's.
const TITLES = new Set([
	'doc',
	'kapteeni',
	'sheriffi',
	'kersantti',
	'don',
	'donna',
	'doña',
	'eversti',
	'luutnantti',
	'sotamies',
	'majuri',
	'kenraali',
	'asianajaja',
	'tuomari',
	'tohtori',
	'senaattori',
	'notaari',
	'korpraali',
	'professori',
	'ratsumies',
	'kuvernööri',
	'pormestari',
	'pankkiiri',
	'ruhtinas',
	'paroni',
	'päällikkö',
	'isä',
	'rouva',
	'herra',
	'neiti',
	'konstaapeli',
	'komisario',
	'madame',
	'capitán',
	'señor',
	'señora',
	'vääpeli',
	'pastori',
	'kreivi',
	'markiisi',
	'ministeri',
	'mister',
	'miss',
	'sir'
]);

// The forms a Finnish word takes before a case ending: the word itself and its
// changed stem, "Keihäs" -> "Keihää(n)", "Kirves" -> "Kirvee(n)", "Vastaus" ->
// "Vastauks(en)", "Mäkinen" -> "Mäkise(n)", "Pieni" -> "Piene(n)".
function wordStems(word: string): string[] {
	const stems = [word];
	if (word.length < 4) return stems;
	const stemmed = word
		.replace(/([aä])s$/u, '$1$1')
		.replace(/([eiu])s$/u, (_, vowel: string) => (vowel === 'u' ? 'uks' : `${vowel}${vowel}`))
		.replace(/ys$/u, 'yks')
		.replace(/nen$/u, 'se')
		.replace(/([^aeiouyäö])i$/u, '$1e');
	if (stemmed !== word) stems.push(stemmed);
	// -is also takes -ikse- ("Mustavaris" -> "Mustavariks(en)"), besides -ii-
	// ("Kaunis" -> "Kaunii(n)")
	if (/[^aeiouyäö]is$/u.test(word)) stems.push(word.replace(/is$/u, 'iks'));
	// a common word in -ar or -är takes -e-, the consonant before in the strong
	// grade: "tytär" -> "tyttäre(n)", "sisar" -> "sisare(n)"
	if (/^\p{Ll}.*[aä]r$/u.test(word)) {
		stems.push(`${word.replace(/([aeiouyäö])([kpt])([aä]r)$/u, '$1$2$2$3')}e`);
	}
	// a word ending in a vowel and -s with a long vowel stem has the consonant
	// before it in the strong grade: "Kuningas" -> "Kuninkaa(n)", "Rikas" ->
	// "Rikkaa(n)", "Hidas" -> "Hitaa(n)", "Varvas" -> "Varpaa(n)"
	const longVowel = word.match(/^(.*?)([^aeiouyäö]+)([aäei])s$/u);
	if (longVowel) {
		const [, start, consonants, vowel] = longVowel;
		const strong: Record<string, string> = {
			ng: 'nk',
			mm: 'mp',
			nn: 'nt',
			ll: 'lt',
			rr: 'rt',
			k: 'kk',
			p: 'pp',
			t: 'tt',
			d: 't',
			v: 'p'
		};
		const ending = Object.keys(strong).find((weak) => consonants.endsWith(weak));
		if (ending) {
			const strengthened = consonants.slice(0, -ending.length) + strong[ending];
			stems.push(`${start}${strengthened}${vowel}${vowel}`);
		}
	}
	// -si after a vowel becomes -de ("Susi" -> "Sude(lle)"), after n, r or l
	// the consonant doubles ("Sudenkynsi" -> "Sudenkynne(lle)", "Varsi" ->
	// "Varre(n)")
	if (/[aeiouyäö]si$/u.test(word)) stems.push(word.replace(/si$/u, 'de'));
	const doubled = word.match(/([nrl])si$/u);
	if (doubled) stems.push(word.replace(/si$/u, `${doubled[1]}e`));
	// consonant gradation before the last vowel: "Täplähäntä" -> "Täplähännä(n)",
	// "Kampa" -> "Kamma(n)", "Lupa" -> "Luva(n)"
	const gradation: Array<[RegExp, string]> = [
		[/nt([aeiouyäö])$/u, 'nn$1'],
		[/mp([aeiouyäö])$/u, 'mm$1'],
		[/lt([aeiouyäö])$/u, 'll$1'],
		[/rt([aeiouyäö])$/u, 'rr$1'],
		[/nk([aeiouyäö])$/u, 'ng$1'],
		[/([kpt])\1([aeiouyäö])$/u, '$1$2'],
		[/([aeiouyäöhlr])t([aeiouyäö])$/u, '$1d$2'],
		[/([aeiouyäö])p([aeiouyäö])$/u, '$1v$2']
	];
	for (const [pattern, weak] of gradation) {
		if (pattern.test(word)) {
			stems.push(word.replace(pattern, weak));
			break;
		}
	}
	// a word ending in a consonant and -e lengthens the e, the consonant in the
	// strong grade: "Pyörre" -> "Pyörtee(n)", "Osake" -> "Osakkee(n)",
	// "Kirje" -> "Kirjee(n)"
	if (/[^aeiouyäö]e$/u.test(word)) {
		const strong: Array<[RegExp, string]> = [
			[/rre$/u, 'rte'],
			[/lle$/u, 'lte'],
			[/nne$/u, 'nte'],
			[/mme$/u, 'mpe'],
			[/nge$/u, 'nke'],
			[/([aeiouyäö])([kpt])e$/u, '$1$2$2e'],
			[/de$/u, 'te'],
			[/([aeiouyäö])ve$/u, '$1pe']
		];
		const rule = strong.find(([pattern]) => pattern.test(word));
		stems.push(`${rule ? word.replace(rule[0], rule[1]) : word}e`);
	}
	return stems;
}

// A word stem with an optional Finnish case ending, as a pattern. After a
// consonant the ending starts with a vowel ("Tomin", "Tomille"), after a vowel
// with a vowel or n, l, s, t, k or h ("Joen", "Joelle", "Joesta"); a foreign
// name may take it after an apostrophe ("Ducaux'n"). So "the Tombs" is not Tom.
function inflectedForm(stem: string): string {
	const vowel = '[aeiouyäöéè]';
	const ending = /[aeiouyäöéè]$/iu.test(stem)
		? `(?:'\\p{Ll}{1,4}|(?:${vowel}|[nlstkh])\\p{Ll}{0,3})?`
		: `(?:'\\p{Ll}{1,4}|${vowel}\\p{Ll}{0,3})?`;
	return `${escapeRegExp(stem)}${ending}`;
}

// A name with every capitalised word in any inflected form, as a pattern
// source: "Ison Joen" is "Iso Joe"; a title in lower case before a name is not
// inflected ("sheriffiksi Amos Balderin" is Amos Balder). Built once per name:
// building the patterns was most of the work of linking the names in a list
// of cards, which a phone did slowly.
const inflectedSources = new Map<string, string>();
function inflectedName(name: string): string {
	let source = inflectedSources.get(name);
	if (source === undefined) {
		const words = name.split(' ');
		source = words
			.map((word, index) =>
				index < words.length - 1 && /^\p{Ll}/u.test(word)
					? escapeRegExp(word)
					: `(?:${wordStems(word).map(inflectedForm).join('|')})`
			)
			.join(' ');
		inflectedSources.set(name, source);
	}
	return source;
}

// The mention of a name in a text (see mentionSegments), one pattern per name.
const mentionPatterns = new Map<string, RegExp>();
function mentionPattern(name: string): RegExp {
	let pattern = mentionPatterns.get(name);
	if (!pattern) {
		pattern = new RegExp(`(^|[^\\p{L}])(${inflectedName(name)})(?![\\p{L}])`, 'gu');
		mentionPatterns.set(name, pattern);
	}
	return pattern;
}

// Whether a text names someone by the name, inflected, and not as the start of
// a longer name ("Ben Colbertin" does not name Ben), nor a place ("San
// Estebanin linnoitus").
const namedAlonePatterns = new Map<string, RegExp>();
function namedAlone(text: string, name: string): boolean {
	let pattern = namedAlonePatterns.get(name);
	if (!pattern) {
		pattern = new RegExp(
			`(^|[^\\p{L}])(?<!(?:San|Santa|Fort)\\s+)${inflectedName(name)}(?![\\p{L}'])(?!\\s+\\p{Lu})`,
			'u'
		);
		namedAlonePatterns.set(name, pattern);
	}
	return pattern.test(text);
}

function escapeRegExp(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Splits a role or destiny text into italic/plain segments and marks the
// mentions of other villains of the story. A name may carry a Finnish case
// ending ("Pattermanille", "Ducaux'n"); the whole inflected word is the
// mention. Longer names win over shorter ones they contain, and a name shared
// by several villains is not linked, since it could mean either.
// A card's texts are split once for a story's villains: the same text of the
// same villain gives the same segments when the card is drawn again (the
// segments are not to be changed by the caller).
const mentionSegmentCache = new WeakMap<MentionTarget[], Map<string, MentionSegment[]>>();

export function mentionSegments(
	text: string,
	targets: MentionTarget[],
	selfKey: string
): MentionSegment[] {
	let byText = mentionSegmentCache.get(targets);
	if (!byText) {
		byText = new Map();
		mentionSegmentCache.set(targets, byText);
	}
	const cacheKey = `${selfKey}\n${text}`;
	let segments = byText.get(cacheKey);
	if (!segments) {
		segments = computeMentionSegments(text, targets, selfKey);
		byText.set(cacheKey, segments);
	}
	return segments;
}

function computeMentionSegments(
	text: string,
	targets: MentionTarget[],
	selfKey: string
): MentionSegment[] {
	const owners = new Map<string, Set<string>>();
	const firstNamesAlone = new Set<string>();
	const lastNamesByKey = new Map<string, string[]>();
	// Each villain's one-word names (first names, last names, nicknames), and
	// which of them are first names, in lower case.
	const wordsByKey = new Map<string, { words: string[]; firstNames: Set<string> }>();
	for (const target of targets) {
		wordsByKey.set(target.key, {
			words: target.names.filter((name) => !name.includes(' ')).map((name) => name.toLowerCase()),
			firstNames: new Set((target.firstNames ?? []).map((name) => name.toLowerCase()))
		});
		if (target.key === selfKey) continue;
		for (const name of target.names) {
			const owner = owners.get(name) ?? new Set<string>();
			owner.add(target.key);
			owners.set(name, owner);
		}
		for (const name of target.firstNames ?? []) firstNamesAlone.add(`${target.key}\n${name}`);
		lastNamesByKey.set(target.key, target.lastNames ?? []);
	}
	// The surnames of the villain whose text this is: a relative of theirs is
	// named by first name alone ("Jimin veli" in Sanders's text is Jim Sanders).
	const selfLastNames = (targets.find((target) => target.key === selfKey)?.lastNames ?? []).map(
		(name) => name.toLowerCase()
	);
	const relativeOf = (keys: string[]): string | null => {
		const relatives = keys.filter((key) =>
			(lastNamesByKey.get(key) ?? []).some((name) => selfLastNames.includes(name.toLowerCase()))
		);
		return relatives.length === 1 ? relatives[0] : null;
	};
	// A word of kinship right before or after a mention.
	const kinshipNear = (before: string, after: string): boolean => {
		const previous = before.match(/([\p{L}-]+)[^\p{L}]*$/u)?.[1]?.toLowerCase() ?? '';
		const next = after.match(/^[^\p{L}]*([\p{L}-]+)/u)?.[1]?.toLowerCase() ?? '';
		return KINSHIP.some((word) => previous.startsWith(word) || next.startsWith(word));
	};
	// A first name shared by several villains means the one known by that first
	// name only, when there is exactly one such: "Samin" is Sam, not Sam Higgins
	// or Sam Melvin, who are mentioned by their surnames. (Next to a word of
	// kinship, a relative of the same surname comes first; see below.)
	const nameOwner = (name: string, keys: Set<string>): string | null => {
		if (keys.size === 1) return [...keys][0];
		const onlyFirstName = [...keys].filter(
			(key) =>
				firstNamesAlone.has(`${key}\n${name}`) && (lastNamesByKey.get(key) ?? []).length === 0
		);
		if (onlyFirstName.length === 1) return onlyFirstName[0];
		// of several known by that first name only, a villain with a rank is
		// named with it ("Kapteeni Tom"): "Tomin" alone is the one without
		const unranked = onlyFirstName.filter(
			(key) => !targets.find((target) => target.key === key)?.ranked
		);
		if (unranked.length === 1) return unranked[0];
		// likewise a shared last name means the one known by it alone: "Bakerille"
		// is Baker, not Freddie Baker, who is mentioned with his first name
		const onlyLastName = [...keys].filter(
			(key) =>
				(lastNamesByKey.get(key) ?? []).includes(name) &&
				(wordsByKey.get(key)?.firstNames.size ?? 0) === 0
		);
		if (onlyLastName.length === 1) return onlyLastName[0];
		// otherwise the one whose own texts name someone this text names too
		// ("Joen ja Tomin rikostoveri": the Tom whose text is "Joen kaveri"), or
		// else the villain whose text this is
		const plainText = text.replace(/<\/?i>/g, '');
		// (only worth the comparing when the name is in this text at all)
		const pattern = mentionPattern(name);
		pattern.lastIndex = 0;
		const appears = pattern.test(plainText);
		pattern.lastIndex = 0;
		if (!appears) return null;
		const named = targets
			.filter((target) => !keys.has(target.key) && target.key !== selfKey)
			.flatMap((target) => target.names)
			.filter((other) => other !== name && namedAlone(plainText, other));
		const selfNames = targets.find((target) => target.key === selfKey)?.names ?? [];
		for (const wanted of [named, selfNames]) {
			const linked = [...keys].filter((key) =>
				(targets.find((target) => target.key === key)?.texts ?? []).some((own) =>
					wanted.some((other) => namedAlone(own, other))
				)
			);
			if (linked.length === 1) return linked[0];
		}
		return null;
	};
	const names = [...owners.entries()]
		.map(([name, keys]) => ({
			name,
			key: nameOwner(name, keys),
			relative: keys.size > 1 ? relativeOf([...keys]) : null
		}))
		// a name shared with no owner is kept for a gang named by it (see below)
		.sort((a, b) => b.name.length - a.name.length);
	const isFirstNameAlone = (key: string, name: string) => firstNamesAlone.has(`${key}\n${name}`);
	const isLastNameAlone = (key: string, name: string) =>
		(lastNamesByKey.get(key) ?? []).includes(name);
	// Someone else's first name right before a surname: "Howard MacLean" is not
	// Norman MacLean (a villain's own first name before it makes a longer match),
	// nor "Chris Owensin" Stan Owens. Still the villain's: a title ("Kapteeni
	// Garridon"), a hero, the villain's own first name or nickname, also
	// misspelt ("Cobra Galindezin", "Willy Fogartyn" for Willly), or another
	// villain's surname or nickname ("senaattori Russelilta Masonin").
	const otherFirstNamePrecedes = (key: string, before: string): boolean => {
		const match = before.match(/(^|[^\s])(\s*)(\p{Lu}[\p{L}'-]*)\s+$/u);
		if (!match) return false;
		const preceding = match[3].toLowerCase();
		// a Finnish word capitalised at the start of the text or a sentence is no
		// first name ("Yksi Randolphin miehistä", "Mainitaan Clantonin"), but a
		// name there is ("John Sutter ampui" is not Victor Sutter)
		const sentenceStart = match[1] === '' || /[.:;!?]/.test(match[1]);
		if (sentenceStart && looksFinnish(preceding)) return false;
		if (NAME_PARTICLES.has(preceding)) return false;
		// a villain known by surname only may have a first name the data lacks
		// ("Tom Rebo" for Rebo)
		if ((wordsByKey.get(key)?.firstNames.size ?? 0) === 0) return false;
		if (TITLES.has(preceding)) return false;
		if (HEROES.some((hero) => preceding.startsWith(hero))) return false;
		if ((wordsByKey.get(key)?.words ?? []).some((word) => preceding.startsWith(word.slice(0, 3)))) {
			return false;
		}
		for (const [other, { words, firstNames }] of wordsByKey) {
			if (other === key) continue;
			if (words.some((word) => !firstNames.has(word) && preceding.startsWith(word))) return false;
		}
		return true;
	};
	// Someone else's surname right after a first name: "Johnny Boyettin" is not
	// Johnny Behan, "Tom Blackburn" is not a villain called just Tom, and "Red
	// Corralissa" is a place. A surname starting like the villain's own (a
	// misspelling, "Sam Ketcumin") still links, and so does a first name
	// followed by a hero ("Trevorin Texille") or another villain of the story
	// ("Mandip Mefiston").
	// A capitalised word right after a surname that is no hero and no villain's
	// name: the surname is part of another name, a company or a place
	// ("Standish Oilin omistajista"), not the villain.
	const nameContinues = (rest: string): boolean => {
		const following = rest.match(/^\s+(\p{Lu}\p{L}*)/u)?.[1]?.toLowerCase();
		if (!following) return false;
		if (HEROES.some((hero) => following.startsWith(hero))) return false;
		for (const { words } of wordsByKey.values()) {
			if (words.some((word) => following.startsWith(word.slice(0, 3)))) return false;
		}
		return true;
	};
	const otherSurnameFollows = (key: string, rest: string): boolean => {
		const following = rest.match(/^\s+(\p{Lu}\p{L}*)/u)?.[1]?.toLowerCase();
		if (!following) return false;
		if (HEROES.some((hero) => following.startsWith(hero))) return false;
		// another villain's own name, not just their surname ("Chris Owensin" is a
		// full name: Chris with the surname of Stan Owens)
		const isSurname = (other: string, name: string) =>
			(lastNamesByKey.get(other) ?? []).includes(name);
		if (
			names.some(
				({ name, key: other }) =>
					other !== null &&
					other !== key &&
					following.startsWith(name.toLowerCase()) &&
					!isSurname(other, name)
			)
		) {
			return false;
		}
		const lastNames = lastNamesByKey.get(key) ?? [];
		return !lastNames.some((lastName) => following.startsWith(lastName.slice(0, 3).toLowerCase()));
	};

	const segments: MentionSegment[] = [];
	for (const segment of italicSegments(text)) {
		const taken: Array<{ start: number; end: number; key: string }> = [];
		const lowerText = segment.text.toLowerCase();
		// an italic text is a title or the name of a group, not the villain:
		// "Kobran hampaat" is a gang, not Kobra
		for (const { name, key: owner, relative } of segment.italic ? [] : names) {
			// a quick look first: a name whose first two letters are nowhere in the
			// text cannot be in it (its inflected forms keep them: "Susi", "Suden")
			if (!lowerText.includes(name.slice(0, 2).toLowerCase())) continue;
			// every capitalised word of a name may be inflected (see inflectedName);
			// the shared pattern starts each search from the beginning
			const pattern = mentionPattern(name);
			pattern.lastIndex = 0;
			for (const match of segment.text.matchAll(pattern)) {
				const start = (match.index ?? 0) + match[1].length;
				const end = start + match[2].length;
				if (taken.some((range) => start < range.end && end > range.start)) continue;
				// a family named by the name, not one villain: "Chesterin
				// rosvoveljeksistä", "Santanan serkuksena"; a full name still is the
				// villain ("Jack Thunderin Perheen", a gang named after him)
				if (!name.includes(' ') && SIBLING_GROUP.test(segment.text.slice(end))) continue;
				if (!name.includes(' ') && BUSINESS.test(segment.text.slice(end))) continue;
				// next to a word of kinship, the relative of the same surname
				// a name after "San", "Santa" or "Fort" is a place: "San Estebanin
				// linnoituksen" is not Esteban de Queretaro
				if (/(?:^|[^\p{L}])(?:San|Santa|Fort)\s+$/u.test(segment.text.slice(0, start))) continue;
				// a gang named by a surname several villains share is its boss's:
				// "Garrasin koplan" is Diego Garras, "koplan pomo"; not a gang named by
				// the family in the plural ("Durbinien koplan")
				if (
					!name.includes(' ') &&
					!/^(?:t|it|ien|jen|iden)$/u.test(match[2].slice(name.length)) &&
					/^\s+\p{L}*(?:kopla|jengi)/iu.test(segment.text.slice(end))
				) {
					const bosses = targets.filter(
						(target) => target.boss && (target.lastNames ?? []).some((last) => last === name)
					);
					const sharers = targets.filter((target) =>
						(target.lastNames ?? []).some((last) => last === name)
					);
					// brothers leading together (Clyde Hogan the boss, Stan his deputy)
					// make it a family gang, not one boss's
					const leaders = sharers.filter((target) => target.leader);
					if (sharers.length > 1 && bosses.length === 1 && leaders.length === 1) {
						if (bosses[0].key !== selfKey) taken.push({ start, end, key: bosses[0].key });
						continue;
					}
				}
				const nearKin = kinshipNear(segment.text.slice(0, start), segment.text.slice(end));
				const key = relative && nearKin ? relative : owner;
				if (!key) continue;
				// the villain's own surname alone, with no word of kinship, is their
				// family or gang, not the relative: "Hoganin koplan pomo" in Clyde
				// Hogan's text is not Stan Hogan
				// Hogan's text is not Stan Hogan; nor are the children or siblings in
				// the plural, of whom the villain is one ("yhtenä Clantonin pojista"
				// in a Clanton's text)
				const pluralKin =
					/^\s+(?:poj(?:at|i)|velje(?:t|ksi)|velji|sisko(?:t|j|i)|sisar(?:et|i)|tyttär(?:et|i))/iu.test(
						segment.text.slice(end)
					);
				if (
					(!nearKin || pluralKin) &&
					isLastNameAlone(key, name) &&
					selfLastNames.includes(name.toLowerCase())
				) {
					continue;
				}
				if (isFirstNameAlone(key, name) && otherSurnameFollows(key, segment.text.slice(end))) {
					continue;
				}
				if (
					isLastNameAlone(key, name) &&
					otherFirstNamePrecedes(key, segment.text.slice(0, start))
				) {
					continue;
				}
				// a surname starting a name of its own, "Standish Oilin" (a company);
				// such a surname is not inflected itself ("Fraseria Silver Holen" is
				// Joe Fraser), except for an English "'s" ("Sutter's Restin")
				const ending = match[2].slice(name.length);
				// an English word with an apostrophe ending of its own is another
				// word: "Jackal's Creekissä" is not Jack
				if (ending !== '' && /^'\p{L}/u.test(segment.text.slice(end))) continue;
				// a Spanish diminutive is another name: "Juanito" is not Juan
				if (/^i(?:t|c|ll)[oa]/u.test(ending)) continue;
				// a people named like the villain: "Yaqui-intiaani" is not Yaqui
				if (/^-intiaan/iu.test(segment.text.slice(end))) continue;
				// a surname in the plural is the family, not one of them:
				// "Standishit tekivät sopimuksen", "Pattersonien talossa"
				if (isLastNameAlone(key, name) && /^(?:t|it|ien|jen|iden)$/u.test(ending)) continue;
				const uninflected = /^(?:'s)?$/u.test(ending);
				if (isLastNameAlone(key, name) && uninflected && nameContinues(segment.text.slice(end))) {
					continue;
				}
				taken.push({ start, end, key });
			}
		}
		taken.sort((a, b) => a.start - b.start);
		let position = 0;
		for (const range of taken) {
			if (range.start > position) {
				segments.push({ text: segment.text.slice(position, range.start), italic: segment.italic });
			}
			segments.push({
				text: segment.text.slice(range.start, range.end),
				italic: segment.italic,
				mention: range.key
			});
			position = range.end;
		}
		if (position < segment.text.length) {
			segments.push({ text: segment.text.slice(position), italic: segment.italic });
		}
	}
	return segments;
}

// A villain is linked only at their first mention on a card: the later ones
// (also those after the keys linked before, in the card's role text) are
// plain text.
export function firstMentions(
	segments: MentionSegment[],
	linkedBefore: string[] = []
): MentionSegment[] {
	const seen = new Set(linkedBefore);
	return segments.map((segment) => {
		if (!segment.mention) return segment;
		if (seen.has(segment.mention)) return { text: segment.text, italic: segment.italic };
		seen.add(segment.mention);
		return segment;
	});
}

// The villains a text links to.
export function mentionedKeys(text: string, targets: MentionTarget[], selfKey: string): string[] {
	return mentionSegments(text, targets, selfKey).flatMap((segment) =>
		segment.mention ? [segment.mention] : []
	);
}

// Opens an external page (e.g. an author's Wikipedia article) in a window of
// its own beside the site. Used as a link's click handler; the link keeps
// href and target="_blank", so where a separate window cannot be opened (or
// on phones) the page opens in a new tab instead.
export function openInOwnWindow(event: MouseEvent): void {
	const link = event.currentTarget as HTMLAnchorElement | null;
	if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return;
	// phones and tablets have no separate windows: keep the new tab
	if (window.matchMedia('(pointer: coarse)').matches) return;
	const width = Math.min(1100, window.screen.availWidth - 80);
	const height = Math.min(900, window.screen.availHeight - 80);
	const opened = window.open(
		link.href,
		'texinroistot-wikipedia',
		`popup,width=${width},height=${height}`
	);
	if (!opened) return; // blocked: the link opens a new tab instead
	opened.opener = null;
	opened.focus();
	event.preventDefault();
}

// Brings a mentioned villain's card (VillainCard with villainKey) into view in
// a story's villain list and highlights it for a moment.
export function showMentionedVillain(container: HTMLElement | undefined, key: string): void {
	const card = container?.querySelector<HTMLElement>(`[data-villain-key="${CSS.escape(key)}"]`);
	if (!card) return;
	card.scrollIntoView({ behavior: 'smooth', block: 'center' });
	card.classList.remove('mention-highlight');
	// restart the highlight animation when the same card is shown again
	void card.offsetWidth;
	card.classList.add('mention-highlight');
	window.setTimeout(() => card.classList.remove('mention-highlight'), 2000);
}

// Villains appearing in several stories get a "Näytä roiston muut tarinat"
// popup; returns the villain hash for those and undefined for the rest.
export function otherStoriesVillainHash(villain: {
	hash: string;
	storyCount?: number;
}): string | undefined {
	return (villain.storyCount ?? 0) > 1 ? villain.hash : undefined;
}

export function buildPageHref(
	pathname: string,
	params: Record<string, string | number | undefined | null>
): string {
	const searchParams = new URLSearchParams();
	for (const [key, value] of Object.entries(params)) {
		if (value === undefined || value === null || value === '') continue;
		searchParams.set(key, String(value));
	}

	const query = searchParams.toString();
	return query ? `${pathname}?${query}` : pathname;
}
