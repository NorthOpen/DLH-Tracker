const RollRules = (() => {
  const titles = {hope:'希望', fear:'恐惧', critical:'关键成功', gm:'主持人'};
  const inRange = (x,min,max) => Number.isInteger(x) && x >= min && x <= max;
  function die(sides) {
    const sample = new Uint8Array(1);
    do crypto.getRandomValues(sample); while (sample[0] >= 256 - 256 % sides);
    return sample[0] % sides + 1;
  }
  const mainDice = gm => gm ? [die(20)] : [die(12),die(12)];
  const sum = faces => faces.reduce((a,b)=>a+b,0);
  function pool(r) {
    const dice=r.faces.length===1 ? [['gm','主持人',20]] : [['hope','希望',12],['fear','恐惧',12]];
    if (r.edge) dice.push(['edge',r.edge>0?'优势':'劣势',6]);
    return dice.map(([key,name,sides],i)=>({key,name,sides,value:r.faces[i]??Math.abs(r.edge),sign:key==='edge'?Math.sign(r.edge):1}));
  }
  function setDice(r,values) {
    r.faces=values.slice(0,r.faces.length);
    if (r.edge) r.edge=Math.sign(r.edge)*values.at(-1);
  }
  const diceTotal=(dice,values)=>sum(values.map((n,i)=>n*dice[i].sign));
  // 同组比较结算点数，逐骰比较骰面。取高或取低时保留原骰参与比较。
  function reroll(r,targets,count,mode,each) {
    const dice=pool(r);
    const selected=dice.filter(d=>targets.includes(d.key));
    if (!selected.length || !inRange(count,1,6) || !['replace','high','low'].includes(mode)) throw Error('请选择要重掷的骰子和次数');
    const rolls=[dice.map(d=>d.value)];
    const batches=[];
    for (let i=0;i<count;i++) {
      const batch=selected.map(d=>({key:d.key,value:die(d.sides)}));
      batches.push(batch);
      rolls.push(dice.map(d=>batch.find(f=>f.key===d.key)?.value??d.value));
    }
    const better=(a,b)=>mode==='high'?a>b:a<b;
    const score=values=>diceTotal(dice,values);
    let kept=rolls.at(-1);
    if (mode!=='replace') kept=rolls.reduce((best,row)=>each?
      row.map((n,i)=>better(n,best[i])?n:best[i]):better(score(row),score(best))?row:best);
    setDice(r,kept);
    const combined=rolls.every(row=>row.some((v,i)=>v!==kept[i]));
    if (combined) rolls.push(kept);
    return {rolls,batches,combined};
  }
  function valid(r,gm) {
    return r && Array.isArray(r.faces) && r.faces.length===(gm?1:2) &&
      r.faces.every(n=>inRange(n,1,gm?20:12)) && inRange(r.edge,-6,6) &&
      inRange(r.bonus,-9999,9999) && inRange(r.delta,-999,999) && inRange(r.cost,0,gm?0:5) &&
      (r.clearStress===undefined || typeof r.clearStress==='boolean') &&
      (r.force==='' || !gm && ['hope','fear'].includes(r.force));
  }
  function result(r) {
    const [hope,fear] = r.faces;
    const kind = !fear ? 'gm' : hope===fear && r.force!=='fear' ? 'critical' : r.force || (hope>fear ? 'hope' : 'fear');
    return {kind,total:sum(r.faces)+r.edge+r.bonus+r.delta};
  }
  // 所有变动都由最后保留的骰组计算，先付经历再领取奖励。
  function settlement(table,person,r) {
    const {kind,total} = result(r);
    const name = person?.name || '主持人';
    const terms=[...r.faces,r.edge,r.bonus,r.delta].filter(Boolean);
    const formula=terms.map((n,i)=>i===0?n:(n>0?' + ':' − ')+Math.abs(n)).join('');
    const title=person?titles[kind]:'';
    const message = name+' · '+total+(title?' '+title:'')+'  ('+formula+')';
    const notice={roll:message,name,kind,title,total,formula};
    if (!person) return {message,notice,apply(){}};
    const [hope,max] = person.values[3], stress = person.values[2][0];
    const gain = kind!=='fear';
    const nextHope = Math.min(max,hope-r.cost+Number(gain));
    const nextFear = Math.min(12,table.fear+Number(!gain));
    const nextStress = Math.max(0,stress-Number(kind==='critical' && r.clearStress!==false));
    const changes = [];
    if (r.cost) changes.push('经历 −'+r.cost+' 希望');
    if (gain) changes.push(hope-r.cost<max ? '希望 +1' : '希望已满');
    else changes.push(table.fear<12 ? '恐惧 +1' : '恐惧已满');
    return {message,notice,changes,apply(){
      person.values[3][0]=nextHope;
      person.values[2][0]=nextStress;
      table.fear=nextFear;
    }};
  }
  return {titles,die,mainDice,pool,setDice,diceTotal,reroll,valid,result,settlement};
})();
