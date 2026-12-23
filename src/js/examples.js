/*
 * examples.js
 * Starter screens shown under Examples in the menu bar.
 *
 * Part of HTML-to-LVGL. MIT License.
 */
(function(H2L){
'use strict';
/* ---------- examples ---------- */
const EX=[
{name:'Smart home',w:480,h:320,mode:'abs',html:`<div class="top">
  <h1>Living room</h1>
  <span class="wifi" data-symbol="WIFI"></span>
  <span class="time" id="clock">18:42</span>
</div>

<div class="grid">
  <div class="card">
    <p class="cap">Main light</p>
    <p class="big" id="light_state">On</p>
    <input type="checkbox" role="switch" id="light_sw" checked onchange="on_light_toggle">
  </div>
  <div class="card">
    <p class="cap">Fan speed</p>
    <p class="big" id="fan_val">60%</p>
    <input type="range" id="fan" min="0" max="100" value="60" onchange="on_fan_change">
  </div>
  <div class="card">
    <p class="cap">Humidity</p>
    <p class="big" id="hum_val">45%</p>
    <progress id="hum" max="100" value="45"></progress>
  </div>
</div>

<div class="scenes">
  <button class="scene" id="btn_night" onclick="on_night_mode">Night mode</button>
  <button class="scene ghost" id="btn_off" onclick="on_all_off">All off</button>
</div>`,css:`body {
  background: #0f1c2e;
  color: #e8eef6;
  padding: 18px;
}
.top {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 16px;
}
h1 { font-size: 24px; margin: 0; flex: 1; }
.wifi { color: #5ad19a; font-size: 16px; }
.time { font-size: 16px; color: #8fa4bd; }

.grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}
.card {
  background: #1a2b42;
  border-radius: 14px;
  padding: 14px;
  height: 150px;
  border: 1px solid #263b57;
}
.cap { margin: 0; font-size: 12px; color: #8fa4bd; }
.big { margin: 8px 0 18px; font-size: 28px; }

input[role=switch] { --on: #5ad19a; --off: #34465f; }
input[type=range]  { width: 100%; --on: #4da3ff; --off: #34465f; }
progress { width: 100%; --on: #f5b942; --off: #34465f; }

.scenes { display: flex; gap: 12px; margin-top: 14px; }
.scene {
  flex: 1;
  height: 48px;
  border: 0;
  border-radius: 12px;
  background: #4da3ff;
  color: #06213f;
  font-size: 16px;
}
.ghost { background: transparent; color: #e8eef6; border: 2px solid #34465f; }`},
{name:'Thermostat',w:320,h:240,mode:'abs',html:`<div class="dial" data-lv="arc" data-min="10" data-max="30"
     data-value="22" id="thermo" onchange="on_setpoint">
</div>
<p class="temp" id="temp_label">22°</p>
<p class="sub">Heating to 22°</p>

<button class="round minus" id="btn_down" onclick="on_temp_down"><span data-symbol="MINUS"></span></button>
<button class="round plus" id="btn_up" onclick="on_temp_up"><span data-symbol="PLUS"></span></button>

<span class="mode" data-symbol="CHARGE"></span>
<div class="led" data-lv="led" id="heat_led"></div>`,css:`body { background: #fff7f0; color: #3a2a20; }

.dial {
  position: absolute;
  left: 70px; top: 30px;
  width: 180px; height: 180px;
  --w: 14px;
  --on: #ff7a3d;
  --off: #f3dccd;
}
.temp {
  position: absolute; margin: 0;
  left: 70px; top: 92px; width: 180px;
  text-align: center;
  font-size: 48px;
}
.sub {
  position: absolute; margin: 0;
  left: 70px; top: 150px; width: 180px;
  text-align: center; font-size: 12px; color: #9a7a66;
}
.round {
  position: absolute; bottom: 18px;
  width: 52px; height: 52px;
  border-radius: 50%; border: 0;
  background: #ffffff; color: #ff7a3d; font-size: 20px;
  box-shadow: 0 4px 12px rgba(255,122,61,.25);
}
.minus { left: 14px; }
.plus  { right: 14px; }
.mode { position: absolute; top: 14px; left: 16px; color: #ff7a3d; font-size: 16px; }
.led  { position: absolute; top: 16px; right: 18px; width: 14px; height: 14px; --on: #ff7a3d; }`},
{name:'Settings list',w:320,h:240,mode:'flex',html:`<header>
  <span data-symbol="LEFT" onclick="on_back"></span>
  Settings
</header>

<div class="list">
  <label class="row">Wi-Fi
    <input type="checkbox" role="switch" id="wifi_sw" checked onchange="on_wifi">
  </label>
  <label class="row">Bluetooth
    <input type="checkbox" role="switch" id="bt_sw" onchange="on_bt">
  </label>
  <div class="row">Mode
    <select id="mode_dd" onchange="on_mode">
      <option>Auto</option><option selected>Cool</option><option>Heat</option>
    </select>
  </div>
  <label class="check"><input type="checkbox" id="upd_cb" checked> Install updates at night</label>
</div>`,css:`body {
  display: flex;
  flex-direction: column;
  background: #eef1f6;
}
header {
  display: flex; align-items: center; gap: 10px;
  height: 44px; padding: 0 14px;
  background: #2f54eb; color: #fff; font-size: 16px;
}
.list {
  display: flex; flex-direction: column; gap: 8px;
  padding: 10px;
}
.row {
  display: flex; align-items: center; justify-content: space-between;
  height: 40px; padding: 0 12px;
  background: #fff; border-radius: 10px;
  font-size: 14px;
}
input[role=switch] { --on: #2f54eb; }
select {
  width: 110px; height: 30px;
  border: 1px solid #ccd3e0; border-radius: 6px; background: #fff;
  font: inherit; padding: 0 8px;
}
.check { font-size: 14px; padding: 4px 4px; accent-color: #2f54eb; }`},
{name:'Round dial',w:240,h:240,mode:'abs',round:true,html:`<div data-lv="arc" id="temp_arc" data-min="10" data-max="35" data-value="22"></div>
<span class="wifi" data-symbol="WIFI"></span>
<h1 id="temp">22°</h1>
<p class="cap">Living room</p>
<button id="btn_eco" onclick="on_eco">Eco</button>`,css:`body {
  background: #0d1420;
  color: #e8eef6;
}
#temp_arc {
  position: absolute; left: 12px; top: 12px;
  width: 216px; height: 216px;
  --w: 12px; --on: #4da3ff; --off: #263447;
}
.wifi, h1, .cap {
  position: absolute; left: 60px; width: 120px;
  margin: 0; text-align: center;
}
.wifi { top: 46px; font-size: 16px; color: #5ad19a; }
h1 { top: 72px; font-size: 48px; }
.cap { top: 134px; font-size: 14px; color: #8fa4bd; }
button {
  position: absolute; left: 80px; top: 166px;
  width: 80px; height: 34px;
  border: 0; border-radius: 17px;
  background: #4da3ff; color: #08131f;
}`}
];

H2L.EXAMPLES=EX;
})(window.H2L=window.H2L||{});
