// Prototype: pure rules only. Never trust client-side counters for real coin awards.
export const rules = Object.freeze({
  "secondsPerCoin": 300,
  "waterCoins": 6,
  "foodCoins": 6,
  "elephantCoins": 6,
  "weeklyCoins": 18,
  "stageNames": [
    "Tiefschlaf",
    "Müde",
    "Neutral",
    "Fröhlich",
    "Überglücklich"
  ],
  "stageMinimum": [
    0,
    3,
    7,
    12,
    18
  ],
  "stageHours": [
    34,
    34,
    34,
    33,
    33
  ]
});

export function advanceCoinRun(remainderSeconds,activeSeconds,interrupted=false){
  if(!Number.isInteger(remainderSeconds)||remainderSeconds<0||remainderSeconds>=300||!Number.isInteger(activeSeconds)||activeSeconds<0)throw new RangeError("Invalid active time");
  const total=(interrupted?0:remainderSeconds)+activeSeconds;
  return {coins:Math.floor(total/300),remainderSeconds:total%300};
}

export function careStage(water,food,elephantReady){
  if(![water,food].every(x=>Number.isInteger(x)&&x>=0&&x<=6)||typeof elephantReady!=="boolean")throw new RangeError("Invalid care");
  const sum=water+food;
  return sum===12?(elephantReady?4:3):sum>=7?2:sum>=3?1:0;
}

export function stageAfterInactivity(startStage,elapsedSeconds){
  if(!Number.isInteger(startStage)||startStage<0||startStage>4||!Number.isFinite(elapsedSeconds)||elapsedSeconds<0)throw new RangeError("Invalid stage or elapsed time");
  let stage=startStage,remaining=elapsedSeconds;
  while(stage>0&&remaining>=rules.stageHours[stage]*3600){remaining-=rules.stageHours[stage]*3600;stage--;}
  return {stage,secondsUntilLower:stage===0?null:rules.stageHours[stage]*3600-remaining};
}

export function nextStageCost(water,food,elephantReady,balance){
  const stage=careStage(water,food,elephantReady);
  if(!Number.isInteger(balance)||balance<0)throw new RangeError("Invalid balance");
  if(stage===4)return null;
  const coins=stage===3?6:rules.stageMinimum[stage+1]-water-food;
  const missing=Math.max(0,coins-balance);
  return {nextStage:stage+1,coins,missingCoins:missing,practiceMinutes:missing*5};
}
