<script lang="ts">
	import FeedbackPopup from '$lib/components/FeedbackPopup.svelte';
	import PaperNotice from '$lib/components/PaperNotice.svelte';

	let feedbackOpen = false;

	const paragraphs = [
		'Tietokanta sisältää kaikki Tex Willer -sarjakuvassa ennen vuotta 2020 Suomessa julkaistut tarinat. Roistoista on huomioitu kaikki ne, joiden nimi tai kutsumanimi on mainittu tarinassa. Jokaiselle roistolle on määritelty rooli, eli millä agendalla kelmi on tarinassa liikkunut. Kohtalo-kenttään on kirjoitettu mitä lurjukselle on ko. tarinassa tapahtunut. Jos kohtalo ei selviä tarinassa, sitä ei ole määritelty. Roiston nimi tarinassa on se, millä nimellä juuri siinä tarinassa roistoa on kutsuttu. Joillakin lieroilla voi olla erilainen kutsumanimi suomennoksesta riippuen. Nimet tähän tietokantaan on poimittu siitä painoksesta, joka minulla on ollut käytettävissä.',
		'Tämä tilasto on täysin subjektiivinen, yhden henkilön näkemys. Roistoksi on määritelty kaikki ne, jotka ovat rikollisia tai vastustavat ystäviämme tarinassa. Osa rikollisista on jo parantanut tapansa ja toimii tarinassa ystäviemme puolella, mutta on silti päätynyt tilastoon. Jos konnan nimi on mainittu tarinassa, mutta maininnasta ei selviä, onko ko. henkilö rikollinen, häntä ei ole merkitty tilastoon. Tällaisia henkilöitä ovat esimerkiksi monet historialliset intiaanipäälliköt, kuten Geronimo, Victorio ym.',
		'Miksi tietokanta ei sisällä 2020-luvun tarinoita? Tex Willer -tarinoiden taso on valitettavasti laskenut 1990-luvulta saakka. Isä ja poika Bonellin kuolema, Nizzin tarinoiden tason lasku ja Bosellin tulo pääkirjoittajaksi ovat muuttaneet sarjakuvaa liikaa. Viime vuosina tarinoita on julkaistu eri formaateissa niin paljon, että johonkin piti vetää raja. Siksi rajasin tilaston vuoteen 2020. Ehkä joskus joku jatkaa tätä tilastoa – quién sabe?',
		'Tarinoiden tietoihin olen saanut lähteeksi Janne Viitalan ylläpitämän tietokannan. Sivuston teknisestä toteutuksesta on vastannut Mikko Kokkoniemi. Kiitos!'
	];

	const permissionNote = 'P.S. Kysy lupa, jos käytät tämän tietokannan tietoja.';

	// On a phone each paragraph is nailed up on its own paper, each a little
	// askew and torn in its own way: the tilt in degrees and where the tears
	// are (percent along the top edge, percent down the side edge, and which
	// side).
	const papers: {
		tilt: number;
		tearX: number;
		tearY: number;
		tearSide: 'left' | 'right';
	}[] = [
		{ tilt: -0.6, tearX: 31, tearY: 58, tearSide: 'left' },
		{ tilt: 0.8, tearX: 60, tearY: 38, tearSide: 'right' },
		{ tilt: -0.4, tearX: 22, tearY: 70, tearSide: 'right' },
		{ tilt: 0.5, tearX: 45, tearY: 45, tearSide: 'left' }
	];
</script>

<svelte:head>
	<title>Info – Texin roistot</title>
</svelte:head>

<section class="info-page">
	<!-- Wide screens: the whole text on one torn paper notice, as on the front page. -->
	<div class="info-whole">
		<!-- the usual folds with the left vertical one moved right, off the
		     paper's edge (static/paper-folds-info-light.webp) -->
		<PaperNotice
			maxWidth="46rem"
			tornCorners={false}
			tearSize={0.5}
			folds="/paper-folds-info-light.webp"
		>
			<article class="info-text">
				<h2>Texin roistot -tietokanta</h2>
				{#each paragraphs as paragraph, index (index)}
					<p>{paragraph}</p>
				{/each}
				<p class="signature">Jouni K</p>
				<p class="feedback-line">
					Tietokannasta ja sivustosta voi antaa palautetta <button
						type="button"
						class="feedback-link"
						on:click={() => (feedbackOpen = true)}>tästä</button
					>.
				</p>
				<p class="permission-line">{permissionNote}</p>
			</article>
		</PaperNotice>
	</div>

	<!-- Phones: each paragraph on its own paper; the heading on the first, the
	     signature and the feedback line on the last. -->
	<div class="info-split">
		{#each paragraphs as paragraph, index (index)}
			<!-- the vertical fold moved left, nearer the middle of a narrow paper -->
			<PaperNotice
				maxWidth="46rem"
				tornCorners={false}
				foldsX="60%"
				tearSize={0.5}
				{...papers[index % papers.length]}
			>
				<article class="info-text">
					{#if index === 0}
						<h2>Texin roistot -tietokanta</h2>
					{/if}
					<p>{paragraph}</p>
					{#if index === paragraphs.length - 1}
						<p class="signature">Jouni K</p>
						<p class="feedback-line">
							Tietokannasta ja sivustosta voi antaa palautetta <button
								type="button"
								class="feedback-link"
								on:click={() => (feedbackOpen = true)}>tästä</button
							>.
						</p>
						<p class="permission-line">{permissionNote}</p>
					{/if}
				</article>
			</PaperNotice>
		{/each}
	</div>
</section>

{#if feedbackOpen}
	<FeedbackPopup on:close={() => (feedbackOpen = false)} />
{/if}

<style>
	.info-page {
		margin: 1rem 1.5rem 0;
	}

	/* one layout at a time; the hidden one is out of the page for screen readers too */
	.info-split {
		display: none;
	}

	.info-text h2 {
		margin: 0 0 0.6rem;
		font-size: 1.4rem;
	}

	.info-text p {
		margin: 0 0 0.75rem;
	}

	.info-text p:last-child {
		margin-bottom: 0;
	}

	.info-text .signature {
		font-style: italic;
	}

	/* the feedback line in the display font, set apart from the text above */
	.info-text .feedback-line {
		margin-top: 1.25rem;
		font-family: var(--font-display);
		font-size: 1.05rem;
		letter-spacing: 0.02em;
	}

	/* the last line of the page, a little apart from the feedback line */
	.info-text .permission-line {
		margin-top: 0.75rem;
		font-weight: 700;
	}

	.feedback-link {
		border: 0;
		padding: 0;
		background: transparent;
		color: var(--accent);
		font: inherit;
		letter-spacing: inherit;
		text-decoration: underline;
		cursor: pointer;
	}

	.feedback-link:hover {
		color: var(--accent-hover);
	}

	@media (max-width: 640px) {
		.info-page {
			margin: 0.75rem 0.75rem 0;
		}

		.info-whole {
			display: none;
		}

		.info-split {
			display: block;
		}
	}
</style>
