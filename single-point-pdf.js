/* Loaded before app.js; application state is only read when a PDF is requested. */
function buildSinglePointPdf(valid, currentAssessment = null) {
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({orientation:'landscape',unit:'mm',format:'a4'});
  const navy=[18,61,85], orange=[235,113,70], ink=[24,48,62], muted=[97,114,123];
  const minimum = state.version < 7 && valid.some(item=>typeof currentAssessment?.choices?.[item.id]==='number'&&currentAssessment.choices[item.id]<1) ? 0 : 1;
  const anchor = (5.5-minimum)/(10-minimum);
  const validGrade = value => typeof value === 'number' && Number.isFinite(value) && value >= minimum && value <= 10;
  const formatGrade = value => (Math.round(value*10)/10).toFixed(1).replace('.',',');
  const complete = Boolean(currentAssessment && valid.length && valid.every(item=>validGrade(currentAssessment.choices?.[item.id])));
  const totalWeight = valid.reduce((sum,item)=>sum+item.weight,0);
  const finalGrade = complete && totalWeight ? valid.reduce((sum,item)=>sum+currentAssessment.choices[item.id]*item.weight,0)/totalWeight : null;
  const title = String(state.title || 'Rubric').trim();
  pdf.setFont('helvetica','bold');pdf.setFontSize(18);
  const titleLines = pdf.splitTextToSize(title,221);
  const ruleY = 22 + Math.max(0,titleLines.length-1)*7;
  const comment = String(currentAssessment?.comment || '').trim();
  pdf.setFont('helvetica','normal');pdf.setFontSize(8);
  const commentLines = comment ? pdf.splitTextToSize(`Toelichting: ${comment}`,269) : [];
  const tableTop = ruleY + 17 + commentLines.length*4;
  const drawHeader = () => {
    pdf.setFont('helvetica','bold');pdf.setFontSize(7);pdf.setTextColor(...orange);pdf.text('SINGLE-POINT RUBRIC',14,11);
    pdf.setTextColor(...navy);pdf.setFontSize(18);pdf.text(titleLines,14,20,{lineHeightFactor:1.1});
    pdf.setDrawColor(...orange);pdf.setLineWidth(.45);pdf.line(14,ruleY,283,ruleY);
    pdf.setFontSize(7);pdf.text('Eindcijfer',259,8.5);
    pdf.setDrawColor(...orange);pdf.roundedRect(259,10,24,10,1.3,1.3);
    if (finalGrade !== null) { pdf.setFontSize(12);pdf.text(formatGrade(finalGrade),271,16.9,{align:'center'}); }
    const identityY=ruleY+7;
    pdf.setFont('helvetica','normal');pdf.setFontSize(8);pdf.setTextColor(...ink);
    const name=String(currentAssessment?.student || ''), teacher=String(currentAssessment?.teacher || '');
    pdf.text(pdf.splitTextToSize(`Naam ${subjectTerms().singular}: ${name}`,145),14,identityY);
    pdf.text(pdf.splitTextToSize(`Docent: ${teacher}`,117),166,identityY);
    if (commentLines.length) { pdf.setFontSize(8);pdf.text(commentLines,14,identityY+7,{lineHeightFactor:1.15}); }
  };
  const slider = (cell,grade) => {
    const x=cell.x+8, width=cell.width-16, y=cell.y+5;
    pdf.setFont('helvetica','bold');pdf.setFontSize(8);pdf.setTextColor(...navy);
    pdf.text(validGrade(grade) ? `Cijfer: ${formatGrade(grade)}` : currentAssessment ? 'Nog niet beoordeeld' : 'Cijfer: ______',x,y);
    const barY=y+5, barH=2.2, standardX=x+width*anchor;
    // The expectation in the central box connects directly to the reference grade.
    pdf.setDrawColor(...navy);pdf.setLineWidth(.3);
    pdf.line(cell.x+cell.width/2,cell.y,standardX,barY-1);
    pdf.setFillColor(210,218,221);pdf.roundedRect(x,barY,width,barH,barH/2,barH/2,'F');
    if (validGrade(grade)) {
      const filledWidth=width*(grade-minimum)/(10-minimum);
      if(filledWidth>0) {pdf.setFillColor(...orange);pdf.rect(x,barY,filledWidth,barH,'F');}
    }
    pdf.setDrawColor(...navy);pdf.setLineWidth(.3);pdf.line(standardX,barY-1,standardX,barY+barH+1);
    pdf.setFont('helvetica','normal');pdf.setFontSize(7);pdf.setTextColor(...muted);
    pdf.text(String(minimum),x,barY+6);pdf.text('5,5',standardX,barY+6,{align:'center'});pdf.text('10',x+width,barY+6,{align:'right'});
    if (validGrade(grade)) {
      pdf.setFillColor(...orange);
      pdf.circle(x+width*(grade-minimum)/(10-minimum),barY+barH/2,1.65,'F');
    }
  };
  const drawnHeaders=new Set(), columnWidths=[269/3.4,269*1.4/3.4,269/3.4];
  const feedbackFor = item => {
    const value=currentAssessment?.feedback?.[item.id];
    if (typeof value === 'string') return {leftTitle:'Feedback (eerdere versie)',left:value,right:''};
    const improvements=String(value?.improvements || ''), note=String(value?.note || '');
    return {leftTitle:note?'Verbeterpunten / eerdere feedback':'Verbeterpunten',left:[improvements,note].filter(Boolean).join('\n\n'),right:String(value?.strengths || '')};
  };
  let nextY=tableTop;
  valid.forEach(item=>{
    const feedback=feedbackFor(item);
    const texts=[`${feedback.leftTitle}\n\n${feedback.left}`,`Verwachting (5,5)\n\n${String(item.description || '')}`,`Sterke punten\n\n${feedback.right}`];
    pdf.setFont('helvetica','normal');pdf.setFontSize(8);
    const estimatedHeight=Math.max(32,...texts.map((text,index)=>pdf.splitTextToSize(text,columnWidths[index]-6).length*8*.352778*1.15+6));
    const criterionTitle=item.title.trim() || 'Naamloos criterium';
    const titleHeight=Math.max(11,pdf.splitTextToSize(criterionTitle,221).length*9*.352778*1.15+6);
    const blockHeight=titleHeight+estimatedHeight+24;
    // Keep an ordinary criterion and its slider together; exceptionally long text
    // is allowed to continue onto another page through AutoTable's row splitting.
    if(nextY>tableTop && blockHeight<=197-tableTop && nextY+blockHeight>197) {pdf.addPage();nextY=tableTop;}
    pdf.autoTable({
      startY:nextY,body:[[{content:criterionTitle,colSpan:3,styles:{minCellHeight:11,fontSize:9,fontStyle:'bold',halign:'left',cellPadding:{top:3,right:46,bottom:3,left:3},fillColor:[245,248,249]}}],texts,[{content:'',colSpan:3,styles:{minCellHeight:24,cellPadding:0,fillColor:[255,255,255]}}]],
      margin:{left:14,right:14,top:tableTop,bottom:13},showHead:'never',rowPageBreak:'avoid',
      styles:{font:'helvetica',fontSize:8,lineHeight:1.15,cellPadding:3,minCellHeight:32,valign:'top',overflow:'linebreak',lineColor:[203,211,214],lineWidth:.2,textColor:ink},
      columnStyles:{0:{cellWidth:columnWidths[0]},1:{cellWidth:columnWidths[1],halign:'center',fillColor:[238,244,246]},2:{cellWidth:columnWidths[2]}},
      didDrawCell(data) {
        if(data.section!=='body') return;
        if(data.row.index===0 && data.cell.colSpan===3) {
          const boxX=data.cell.x+data.cell.width-39, boxY=data.cell.y+2;
          pdf.setFillColor(220,235,240);pdf.roundedRect(boxX,boxY,36,7,1,1,'F');
          pdf.setFont('helvetica','bold');pdf.setFontSize(7);pdf.setTextColor(...navy);
          pdf.text(`Weegfactor ${item.weight}×`,boxX+18,boxY+4.6,{align:'center'});
        }
        if(data.row.index===2 && data.cell.colSpan===3 && data.cell.height>=20) slider(data.cell,currentAssessment?.choices?.[item.id]);
      },
      didDrawPage() {const page=pdf.getCurrentPageInfo().pageNumber;if(!drawnHeaders.has(page)){drawHeader();drawnHeaders.add(page);}}
    });
    nextY=pdf.lastAutoTable.finalY+4;
  });
  if(!valid.length) drawHeader();
  const pages=pdf.getNumberOfPages();
  for(let page=1;page<=pages;page++) {
    pdf.setPage(page);pdf.setFont('helvetica','normal');pdf.setFontSize(7);pdf.setTextColor(...muted);
    pdf.text(`${page} / ${pages}`,283,203,{align:'right'});
  }
  pdf.setProperties({title,subject:'Single-point beoordelingsrubric',creator:'OnlineRubric'});
  return pdf;
}
