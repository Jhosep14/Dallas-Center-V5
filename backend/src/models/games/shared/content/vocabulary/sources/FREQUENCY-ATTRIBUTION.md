# Frozen English frequency measurements

The measurements in `frequency.json` come from **wordfreq 3.1.1**, by **Robyn Speer**, using its English large word list. Only the vocabulary already present in the Dallas source files was measured; this dataset adds no new vocabulary.

Source and documentation: <https://github.com/rspeer/wordfreq>

Upstream attribution notice: <https://github.com/rspeer/wordfreq/blob/master/NOTICE.md>

The frequency data, its extracted measurements here, and the derived numerical complexity scores are provided under **Creative Commons Attribution-ShareAlike 4.0**: <https://creativecommons.org/licenses/by-sa/4.0/>. Changes consist of selecting the imported vocabulary, extracting per-form and per-token frequencies, and computing the documented ordering heuristic.

Credit also goes to the SUBTLEX authors, including Marc Brysbaert and colleagues. SUBTLEX is freely available data: <http://crr.ugent.be/programs-data/subtitle-frequencies>. Other upstream data sources include Google Books Ngrams, the Leeds Internet Corpus, Wikipedia, ParaCrawl, OPUS OpenSubtitles 2018, and OpenSubtitles. The upstream notice identifies these datasets and their terms.

The wordfreq software itself uses the Apache 2.0 license. It is needed only to refresh measurements and is not bundled in this repository. This frequency attribution does not change the recorded provenance or rights of the original book and supplemental vocabulary sources.
