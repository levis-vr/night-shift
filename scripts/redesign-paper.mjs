import {CANDLE_COLUMNS,PAPER_TEXTS} from './redesign-paper-copy.mjs';

export const LEGACY_CANDLES_PRINT='2026-11-20-candles-v1';
export const MAP_VERIFICATION_CANDLES_PRINT='2026-11-21-candles-v1';
export const CURRENT_CANDLES_PRINT='2026-11-26-candles-v1';
export const CANDLES_PRINT_REVISIONS=[LEGACY_CANDLES_PRINT,MAP_VERIFICATION_CANDLES_PRINT,CURRENT_CANDLES_PRINT];

export function renderPaperVerification(data,escape,{heading=true}={}){
 const text=id=>escape(PAPER_TEXTS['RD.PAPER.'+id]);
 const fingerprint=data.rootFingerprint.match(/.{1,4}/g).join(' ');
 return '<section class="paper-credentials">'+
  (heading?'<h3 data-text-id="RD.PAPER.VERIFY.TITLE">'+text('VERIFY.TITLE')+'</h3>':'')+
  '<dl><dt>'+text('CONTACT.LABEL')+'</dt><dd data-print-contact>'+escape(data.personal.trustedContactDisplay)+'</dd>'+
  '<dt>'+text('ROOT.LABEL')+'</dt><dd class="fp" data-print-root>'+escape(fingerprint)+'</dd></dl></section>';
}

export function renderRedesignPaper(data,siteUrl,escape,{legacy=false}={}){
 const text=id=>escape(PAPER_TEXTS['RD.PAPER.'+id]);
 const paragraph=id=>'<p data-text-id="RD.PAPER.'+id+'">'+text(id)+'</p>';
 const heading=id=>'<h3 data-text-id="RD.PAPER.'+id+'">'+text(id)+'</h3>';
 const clues=CANDLE_COLUMNS.slice(0,4).map((_,index)=>'<li>'+text('PUZZLE.CLUE.0'+(index+1))+'</li>').join('');
 const columns=CANDLE_COLUMNS.map(title=>'<th scope="col">'+escape(title)+'</th>').join('');
 const cells=CANDLE_COLUMNS.map(()=>'<td>____</td>').join('');
 const access=legacy?'<section class="paper-access">'+heading('ACCESS.TITLE')+
  '<p class="site-address"><a href="'+escape(siteUrl)+'">'+escape(siteUrl)+'</a></p>'+
  '<p class="access-explanation">'+text('ACCESS')+'</p></section>'+renderPaperVerification(data,escape):'';
 return '<article class="opening-letter candles-paper"><h2>'+escape(data.personal.recipientName)+',</h2>'+
  paragraph('INVITATION')+paragraph('INTRO')+paragraph('KEEP')+
  '<p class="paper-sender">'+(data.anonymousReview?escape(data.personal.organizerName):text('SIGNATURE'))+'</p>'+
  '<section class="paper-puzzle">'+heading('PUZZLE.TITLE')+paragraph('PUZZLE.BODY')+'<ul>'+clues+'</ul>'+
  '<table data-text-id="RD.PAPER.PUZZLE.TABLE"><thead><tr>'+columns+'</tr></thead><tbody><tr>'+cells+'</tr></tbody></table>'+
  paragraph('PUZZLE.READ')+'</section>'+access+'</article>';
}
