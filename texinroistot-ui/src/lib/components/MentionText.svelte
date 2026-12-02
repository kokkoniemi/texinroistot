<script lang="ts">
	import { createEventDispatcher } from 'svelte';
	import { firstMentions, mentionSegments } from '$lib/listing/shared';
	import type { MentionTarget } from '$lib/listing/shared';

	// A role or destiny text with italic markup, where names of the story's
	// other villains are links that open (scroll to) that villain's card.
	export let text: string;
	export let targets: MentionTarget[];
	// The villain whose text this is; its own names are not linked.
	export let selfKey: string;
	// Villains already linked earlier on the card: linked only once.
	export let linkedBefore: string[] = [];

	const dispatch = createEventDispatcher<{ mention: string }>();

	$: segments = firstMentions(mentionSegments(text, targets, selfKey), linkedBefore);

	// A link is a button, and a line may break between a button and the comma
	// after it ("Jim Vernonin, John Rackamin"): the punctuation right after a
	// link goes with it, so it stays on the link's line.
	type Piece = { text: string; italic: boolean; mention?: string; tail?: string };
	$: pieces = segments.reduce<Piece[]>((all, segment) => {
		const previous = all[all.length - 1];
		if (previous?.mention && !segment.mention) {
			const tail = segment.text.match(/^[,.;:!?)”"'»]+/u)?.[0] ?? '';
			if (tail) {
				previous.tail = tail;
				const rest = segment.text.slice(tail.length);
				if (rest) all.push({ text: rest, italic: segment.italic });
				return all;
			}
		}
		all.push({ text: segment.text, italic: segment.italic, mention: segment.mention });
		return all;
	}, []);
</script>

{#each pieces as piece, index (index)}{#if piece.mention}{@const key = piece.mention}<span
			class="mention-with-tail"
			><button type="button" class="mention-link" on:click={() => dispatch('mention', key)}
				>{#if piece.italic}<em>{piece.text}</em>{:else}{piece.text}{/if}</button
			>{piece.tail ?? ''}</span
		>{:else if piece.italic}<em>{piece.text}</em>{:else}{piece.text}{/if}{/each}

<style>
	.mention-with-tail {
		white-space: nowrap;
	}

	.mention-link {
		border: 0;
		padding: 0;
		background: transparent;
		color: inherit;
		font: inherit;
		text-decoration: underline;
		text-decoration-style: dotted;
		text-underline-offset: 2px;
		cursor: pointer;
	}

	.mention-link:hover {
		color: var(--accent);
		text-decoration-style: solid;
	}
</style>
