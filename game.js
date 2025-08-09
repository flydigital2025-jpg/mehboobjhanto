
/* Simple Horse Rush demo
 - Pre-race: 6 needle actions where a blue bar moves left-right; click to stop and score accuracy.
 - Race: Player horse vs Bot. Bot speed depends on average pre-race accuracy.
 - Controls: On-screen Forward/Back buttons. Final neck-bend near finish to boost.
*/
const NUM_ACTIONS = 6;
let actions = [];
let timeLeft = 30;
let timerInterval = null;
let testStarted = false;
let allDone = false;
let averageAccuracy = 0;

const actionsDiv = document.getElementById('actions');
const timeLeftSpan = document.getElementById('time-left');
const startBtn = document.getElementById('start-test');
const testStatus = document.getElementById('test-status');
const raceSection = document.getElementById('race');
const preRaceSection = document.getElementById('pre-race');
const playAgainBtn = document.getElementById('play-again');
const neckBtn = document.getElementById('neck-bend');
const raceInfo = document.getElementById('race-info');

// create actions UI
for(let i=0;i<NUM_ACTIONS;i++){
  const box = document.createElement('div');
  box.className = 'action';
  box.innerHTML = `<strong>Action ${i+1}</strong><div class="needle"><div class="bar"></div><div class="target"></div></div><div class="score"></div>`;
  actionsDiv.appendChild(box);
  actions.push({el: box, bar: box.querySelector('.bar'), scoreEl: box.querySelector('.score'),
                pos:0, dir:1, running:true, stopped:false, accuracy:null, targetStart: 60 + Math.random()*20}); // targetStart percentage
}

// animate needles
function animateNeedles(){
  actions.forEach(a=>{
    if(!a.stopped){
      a.pos += a.dir * (0.6 + Math.random()*0.6);
      if(a.pos > 96){ a.pos = 96; a.dir = -1; }
      if(a.pos < 0){ a.pos = 0; a.dir = 1; }
      a.bar.style.left = a.pos + '%';
      // position target (targetStart) as percentage from right for variety
      a.el.querySelector('.target').style.right = (100 - a.targetStart) + '%';
    }
  });
  if(!allDone) requestAnimationFrame(animateNeedles);
}

animateNeedles();

// click to stop each action
actions.forEach((a, idx)=>{
  a.el.addEventListener('click', ()=>{
    if(a.stopped || allDone) return;
    a.stopped = true;
    const accuracy = 100 - Math.abs(a.pos - a.targetStart); // higher is better
    a.accuracy = Math.max(0, Math.round(accuracy));
    a.scoreEl.textContent = 'Accuracy: ' + a.accuracy + '%';
    a.bar.style.background = '#10b981';
    checkAllStopped();
  });
});

function checkAllStopped(){
  if(actions.every(a=>a.stopped)){
    allDone = true;
    clearInterval(timerInterval);
    computeAverage();
    testStatus.textContent = 'All actions done. Average accuracy: ' + averageAccuracy + '%';
    startBtn.disabled = false;
  }
}

function computeAverage(){
  const total = actions.reduce((s,a)=> s + (a.accuracy||0), 0);
  averageAccuracy = Math.round(total / NUM_ACTIONS);
}

// timer
function startTimer(){
  timeLeft = 30;
  timeLeftSpan.textContent = timeLeft;
  timerInterval = setInterval(()=>{
    timeLeft -= 1;
    timeLeftSpan.textContent = timeLeft;
    if(timeLeft <= 0){
      clearInterval(timerInterval);
      // stop any running actions
      actions.forEach(a=>{ if(!a.stopped){ a.stopped = true; a.accuracy = Math.round(Math.max(0, 100 - Math.abs(a.pos - a.targetStart))); a.scoreEl.textContent = 'Accuracy: ' + a.accuracy + '%'; }});
      allDone = true;
      computeAverage();
      testStatus.textContent = 'Time up. Average accuracy: ' + averageAccuracy + '%';
      startBtn.disabled = false;
    }
  }, 1000);
}

startBtn.addEventListener('click', ()=>{
  preRaceSection.classList.add('hidden');
  raceSection.classList.remove('hidden');
  startRace();
});

// allow starting the test (enable start button) only after all actions done
function enableStartWhenReady(){
  if(allDone) startBtn.disabled = false;
}
setInterval(enableStartWhenReady, 500);

// start the skill test initially: user clicks on actions to stop. Start timer automatically
if(!testStarted){
  testStarted = true;
  startTimer();
}

// RACE LOGIC
const canvas = document.getElementById('raceCanvas');
const ctx = canvas.getContext('2d');
const finishX = canvas.width - 120;
let player = {x:50, y:60, color:'#1e40af', speed:0, maxSpeed:4, stamina:100};
let bot = {x:50, y:150, color:'#b91c1c', speed:0, maxSpeed:4, stamina:100, aiFactor:1};
let racing = false;
let forwardPressed = false;
let backPressed = false;
let neckUsed = false;
let winner = null;
let lastTimestamp = null;

function startRace(){
  // set bot aiFactor based on accuracy
  bot.aiFactor = 0.6 + (averageAccuracy/100) * 1.4; // between ~0.6 and 2.0
  player.speed = 0; bot.speed = 0;
  player.maxSpeed = 3 + (averageAccuracy/100)*2; // player's potential speed influenced by accuracy
  bot.maxSpeed = 3 + (bot.aiFactor/2);
  racing = true;
  neckUsed = false;
  winner = null;
  document.getElementById('neck-bend').classList.add('hidden');
  playAgainBtn.classList.add('hidden');
  raceInfo.textContent = 'Race started! Use Forward to speed up.';
  lastTimestamp = performance.now();
  requestAnimationFrame(loop);
}

function loop(ts){
  if(!racing) return;
  const dt = (ts - lastTimestamp)/16.67; // ~60fps baseline
  lastTimestamp = ts;
  // update bot
  bot.speed += 0.02 * bot.aiFactor * dt;
  if(bot.speed > bot.maxSpeed) bot.speed = bot.maxSpeed;
  // player controls influence speed
  if(forwardPressed){ player.speed += 0.12 * dt; }
  if(backPressed){ player.speed -= 0.12 * dt; }
  // natural drag
  player.speed *= 0.985;
  if(player.speed > player.maxSpeed) player.speed = player.maxSpeed;
  if(player.speed < 0) player.speed = 0;
  // update positions
  player.x += player.speed * dt;
  bot.x += bot.speed * dt;
  // stamina reduces speed slowly if low
  if(player.stamina < 30) player.speed *= 0.995;
  if(bot.stamina < 30) bot.speed *= 0.995;
  // reveal neck-bend near finish
  if(player.x > finishX - 220 && !neckUsed){
    document.getElementById('neck-bend').classList.remove('hidden');
  }
  // check finish
  if(player.x >= finishX || bot.x >= finishX){
    racing = false;
    if(player.x >= finishX && bot.x >= finishX){
      winner = (player.x > bot.x) ? 'You' : 'Bot';
    } else {
      winner = (player.x >= finishX) ? 'You' : 'Bot';
    }
    raceInfo.textContent = 'Race finished! Winner: ' + winner + ' (Avg accuracy: ' + averageAccuracy + '%)';
    document.getElementById('play-again').classList.remove('hidden');
    document.getElementById('neck-bend').classList.add('hidden');
    draw(); // final draw
    return;
  }
  draw();
  requestAnimationFrame(loop);
}

function draw(){
  ctx.clearRect(0,0,canvas.width,canvas.height);
  // draw finish line
  ctx.fillStyle = '#222';
  ctx.fillRect(finishX+40, 0, 4, canvas.height);
  ctx.font = '14px Arial';
  ctx.fillText('FINISH', finishX+48, 14);
  // draw track lanes
  ctx.fillStyle = '#fff';
  ctx.fillRect(20, 20, canvas.width-40, 80);
  ctx.fillRect(20, 120, canvas.width-40, 80);
  // draw horses as rectangles with small head
  // player
  ctx.fillStyle = player.color;
  ctx.fillRect(player.x, player.y, 80, 30);
  ctx.fillStyle = '#000';
  ctx.fillRect(player.x+70, player.y+8, 12, 12); // head
  // bot
  ctx.fillStyle = bot.color;
  ctx.fillRect(bot.x, bot.y, 80, 30);
  ctx.fillStyle = '#000';
  ctx.fillRect(bot.x+70, bot.y+8, 12, 12);
  // draw speeds
  ctx.fillStyle = '#000';
  ctx.fillText('You: ' + player.speed.toFixed(2), 20, 18);
  ctx.fillText('Bot: ' + bot.speed.toFixed(2), 20, 110);
}

// controls
document.getElementById('btn-forward').addEventListener('mousedown', ()=> forwardPressed = true);
document.getElementById('btn-forward').addEventListener('mouseup', ()=> forwardPressed = false);
document.getElementById('btn-forward').addEventListener('touchstart', (e)=>{ e.preventDefault(); forwardPressed=true; });
document.getElementById('btn-forward').addEventListener('touchend', (e)=>{ e.preventDefault(); forwardPressed=false; });

document.getElementById('btn-back').addEventListener('mousedown', ()=> backPressed = true);
document.getElementById('btn-back').addEventListener('mouseup', ()=> backPressed = false);
document.getElementById('btn-back').addEventListener('touchstart', (e)=>{ e.preventDefault(); backPressed=true; });
document.getElementById('btn-back').addEventListener('touchend', (e)=>{ e.preventDefault(); backPressed=false; });

// neck-bend logic
neckBtn.addEventListener('click', ()=>{
  if(neckUsed || !racing) return;
  neckUsed = true;
  // success probability increases with accuracy (simple check)
  const chance = Math.min(95, 30 + averageAccuracy*0.6);
  if(Math.random()*100 < chance){
    player.speed += 1.5; // instant boost
    raceInfo.textContent = 'Neck bend successful! Speed boost given.';
  } else {
    raceInfo.textContent = 'Neck bend missed.';
    player.speed -= 0.6;
  }
  neckBtn.classList.add('hidden');
});

playAgainBtn.addEventListener('click', ()=> location.reload());

// make buttons also work with keyboard
window.addEventListener('keydown', (e)=>{
  if(e.key === 'ArrowRight') forwardPressed = true;
  if(e.key === 'ArrowLeft') backPressed = true;
});
window.addEventListener('keyup', (e)=>{
  if(e.key === 'ArrowRight') forwardPressed = false;
  if(e.key === 'ArrowLeft') backPressed = false;
});
