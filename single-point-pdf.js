/* Loaded before app.js; application state is only read when a PDF is requested. */
function buildSinglePointPdf(valid, currentAssessment = null) {
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({orientation:'landscape',unit:'mm',format:'a4'});
  const navy=[18,61,85], orange=[235,113,70], ink=[24,48,62], muted=[97,114,123];
  const validGrade = value => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 10;
  const formatGrade = value => (Math.round(value*10)/10).toFixed(1).replace('.',',');
  const complete = Boolean(currentAssessment && valid.length && valid.every(item=>validGrade(currentAssessment.choices?.[item.id])));
  const totalWeight = valid.reduce((sum,item)=>sum+item.weight,0);
  const finalGrade = complete && totalWeight ? valid.reduce((sum,item)=>sum+currentAssessment.choices[item.id]*item.weight,0)/totalWeight : null;
  const hasFeedback = !currentAssessment || valid.some(item=>String(currentAssessment.feedback?.[item.id] || '').trim());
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
    const x=cell.x+4, width=cell.width-8, y=cell.y+Math.min(cell.height-20,5);
    pdf.setFont('helvetica','bold');pdf.setFontSize(8);pdf.setTextColor(...navy);
    pdf.text(validGrade(grade) ? `Cijfer: ${formatGrade(grade)}` : currentAssessment ? 'Nog niet beoordeeld' : 'Cijfer: ______',x,y);
    const barY=y+5, barH=2.2;
    const stops=[[192,77,64],[223,167,63],[70,126,97]];
    for (let index=0;index<100;index++) {
      const position=index/99, part=position<=.55?position/.55:(position-.55)/.45;
      const start=position<=.55?stops[0]:stops[1], end=position<=.55?stops[1]:stops[2];
      pdf.setFillColor(...start.map((value,i)=>Math.round(value+(end[i]-value)*part)));
      pdf.rect(x+width*index/100,barY,width/100+.025,barH,'F');
    }
    const standardX=x+width*.55;
    pdf.setDrawColor(...navy);pdf.setLineWidth(.3);pdf.line(standardX,barY-1,standardX,barY+barH+1);
    pdf.setFont('helvetica','normal');pdf.setFontSize(6);pdf.setTextColor(...muted);
    pdf.text('0',x,barY+6);pdf.text('5,5',standardX,barY+6,{align:'center'});pdf.text('10',x+width,barY+6,{align:'right'});
    if (validGrade(grade)) {
      pdf.setFillColor(255,255,255);pdf.setDrawColor(...navy);pdf.setLineWidth(.45);pdf.circle(x+width*grade/10,barY+barH/2,1.45,'FD');
    }
  };
  const headers=['Criterium','Verwachting (5,5)','Cijfer',...(hasFeedback?['Feedback']:[])];
  const body=valid.map(item=>[`${item.title.trim() || 'Naamloos criterium'}\nGewicht: ${item.weight}x`,String(item.description || ''),'',...(hasFeedback?[String(currentAssessment?.feedback?.[item.id] || '')]:[])]);
  pdf.autoTable({
    startY:tableTop,head:[headers],body,margin:{left:14,right:14,top:tableTop,bottom:13},
    showHead:'everyPage',rowPageBreak:'avoid',
    styles:{font:'helvetica',fontSize:8,cellPadding:3,minCellHeight:26,valign:'top',overflow:'linebreak',lineColor:[203,211,214],lineWidth:.2,textColor:ink},
    headStyles:{fillColor:navy,textColor:255,fontStyle:'bold',minCellHeight:9},
    alternateRowStyles:{fillColor:[245,248,248]},
    columnStyles:{0:{cellWidth:40,fontStyle:'bold'},1:{cellWidth:hasFeedback?93:171},2:{cellWidth:58},...(hasFeedback?{3:{cellWidth:78}}:{})},
    didDrawCell(data) {
      if(data.section==='body' && data.column.index===2 && data.cell.height>=20) slider(data.cell,currentAssessment?.choices?.[valid[data.row.index]?.id]);
    },
    didDrawPage() { drawHeader(); }
  });
  const pages=pdf.getNumberOfPages();
  for(let page=1;page<=pages;page++) {
    pdf.setPage(page);pdf.setFont('helvetica','normal');pdf.setFontSize(7);pdf.setTextColor(...muted);
    pdf.text('De verwachting beschrijft het niveau voor een 5,5. Het eindcijfer is het gewogen gemiddelde.',14,203);
    pdf.text(`${page} / ${pages}`,283,203,{align:'right'});
  }
  pdf.setProperties({title,subject:'Single-point beoordelingsrubric',creator:'OnlineRubric'});
  return pdf;
}
