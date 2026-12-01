<script lang="ts">
	import PaperNotice from '$lib/components/PaperNotice.svelte';
	import type { PageData } from './$types';

	export let data: PageData;

	function formatCount(value: number | null | undefined): string {
		if (value === null || value === undefined) return '...';
		return new Intl.NumberFormat('fi-FI').format(value);
	}

	// What the database holds, counted from the active data version.
	$: counts = [
		{ value: data.activeVersionStats?.villains, label: 'roistoa' },
		{ value: data.activeVersionStats?.stories, label: 'tarinaa' },
		{ value: data.activeVersionStats?.writers, label: 'kertojaa' },
		{ value: data.activeVersionStats?.drawers, label: 'piirtäjää' },
		{ value: data.activeVersionStats?.translators, label: 'suomentajaa' }
	];
</script>

<svelte:head>
	<title>Texin roistot -tietokanta</title>
</svelte:head>

<PaperNotice folds="/paper-folds-front-light.webp" foldsOver>
	<section class="page-front">
		<figure class="front-figure">
			<img
				src="/tex-smack.webp"
				class="front-logo"
				width="900"
				height="466"
				alt="Sarjakuvaruutu: Tex Willer lyö vanginvartijaa"
			/>
			<figcaption>© Fabio Civitelli</figcaption>
		</figure>
		<h1>Texin roistot -tietokanta</h1>

		<p class="counts-intro">Tex Willer -sarjakuvan tietokannassa on</p>
		<ul class="counts">
			{#each counts as count (count.label)}
				<li><strong>{formatCount(count.value)}</strong> <span>{count.label}</span></li>
			{/each}
		</ul>
		<p class="counts-note">
			Tilasto sisältää kaikki Suomessa ennen vuotta 2020 julkaistut Tex Willer -tarinat roistoineen.
		</p>
	</section>
</PaperNotice>

<style>
	.page-front {
		text-align: center;
	}

	/* a comic panel in its own shape, as wide as the paper allows, with the
	   artist's credit under its lower right corner */
	.front-figure {
		max-width: 30rem;
		margin: 0 auto;
		/* centre the panel itself: the fingers reaching past its right border
		   take about 1.6% of the picture's width, so it moves right by half that */
		transform: translateX(0.8%);
	}

	.front-figure figcaption {
		margin-top: 0.2rem;
		/* ends at the panel's right border, inside the fingers that reach past it */
		padding-right: 1.6%;
		text-align: right;
		font-size: 0.75rem;
		font-style: italic;
	}

	.front-logo {
		display: block;
		width: 100%;
		height: auto;
		/* blend the white drawing paper into the notice's paper */
		filter: sepia(0.6);
	}

	h1 {
		margin: 1.2rem 0 0.8rem;
		font-size: 2.1rem;
	}

	.counts-intro {
		margin: 0 0 0.6rem;
		font-size: 1.1rem;
	}

	/* Two columns: the counts right-aligned so they line up, labels beside them. */
	.counts {
		display: grid;
		grid-template-columns: auto auto;
		justify-content: center;
		column-gap: 0.6rem;
		row-gap: 0.15rem;
		margin: 0 auto;
		padding: 0;
		list-style: none;
		font-size: 1.15rem;
	}

	.counts li {
		display: contents;
	}

	.counts strong {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}

	.counts span {
		text-align: left;
	}

	.counts-note {
		margin: 1rem auto 0;
		max-width: 30rem;
		font-size: 0.95rem;
		font-style: italic;
		color: var(--ink-soft);
	}

	@media (max-width: 640px) {
		h1 {
			font-size: 1.6rem;
		}
	}
</style>
