const STORAGE_KEY = 'simple_bookkeeper_tx'
const CONFIG_URL_KEY = 'bookkeeper_gas_url'
const CONFIG_SHEET_KEY = 'bookkeeper_sheet_id'
const API_ENDPOINT = 'https://dummyjson.com/products/1'
let transactions = []
let gasWebAppUrl = ''
let spreadsheetId = ''
const colors = ['#ef4444','#f59e0b','#f97316','#10b981','#3b82f6','#8b5cf6','#ec4899','#06b6d4']

function $(sel){return document.querySelector(sel)}
function $all(sel){return Array.from(document.querySelectorAll(sel))}

function isValidGASUrl(url){
  return /^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/(exec|dev)$/.test(url.trim())
}

function load(){
  const raw = localStorage.getItem(STORAGE_KEY)
  transactions = raw ? JSON.parse(raw) : []
  gasWebAppUrl = localStorage.getItem(CONFIG_URL_KEY) || ''
  spreadsheetId = localStorage.getItem(CONFIG_SHEET_KEY) || ''
  if($('#gasUrlInput')) $('#gasUrlInput').value = gasWebAppUrl
  if($('#sheetIdInput')) $('#sheetIdInput').value = spreadsheetId
}

function save(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions)) }
function saveConfig(url, sheetId){
  gasWebAppUrl = url.trim()
  spreadsheetId = sheetId.trim()
  localStorage.setItem(CONFIG_URL_KEY, gasWebAppUrl)
  localStorage.setItem(CONFIG_SHEET_KEY, spreadsheetId)
  if($('#gasUrlInput')) $('#gasUrlInput').value = gasWebAppUrl
  if($('#sheetIdInput')) $('#sheetIdInput').value = spreadsheetId
}

function isGASEnabled(){ return gasWebAppUrl.trim() !== '' && isValidGASUrl(gasWebAppUrl) && spreadsheetId.trim() !== '' }

function updateSyncStatus(message = '', isError = false){
  const statusEl = $('#syncStatus')
  if(!statusEl) return
  if(!gasWebAppUrl.trim()){
    statusEl.textContent = '尚未設定 GAS Web App URL，資料將先保存在本機。'
    statusEl.style.color = '#b91c1c'
    return
  }
  if(!isValidGASUrl(gasWebAppUrl)){
    statusEl.textContent = 'GAS URL 格式錯誤，請填入形如 https://script.google.com/macros/s/.../exec 的 Web App URL。'
    statusEl.style.color = '#b91c1c'
    return
  }
  if(!spreadsheetId.trim()){
    statusEl.textContent = '請填入 Google 試算表 ID，才能同步到試算表。'
    statusEl.style.color = '#b91c1c'
    return
  }
  if(message){
    statusEl.textContent = message
    statusEl.style.color = isError ? '#b91c1c' : '#047857'
    return
  }
  const unsynced = transactions.filter(t=>!t.synced).length
  statusEl.textContent = unsynced === 0
    ? '資料已同步到 Google 試算表。'
    : `有 ${unsynced} 筆尚未同步。請按「同步到 Google 試算表」上傳。`
  statusEl.style.color = '#374151'
}

async function postToSheet(payload){
  const requestBody = {
    gasUrl: gasWebAppUrl,
    payload,
    sheetId: spreadsheetId.trim(),
    sheetName: 'Sheet1',
  }
  const res = await fetch('/api/sync', {
    method:'POST',
    headers:{'Content-Type':'application/json;charset=UTF-8'},
    body: JSON.stringify(requestBody),
    redirect:'follow',
  })
  const text = await res.text()
  let data = null
  try { data = JSON.parse(text) } catch(e) { }
  if(!res.ok){
    const errorMsg = data && data.error ? data.error : `GAS 回傳 ${res.status}`
    throw new Error(errorMsg)
  }
  if(data && data.success === false) throw new Error(data.error || 'GAS 同步失敗')
  return data
}

async function syncTransaction(tx){
  if(!isGASEnabled()) return false
  try {
    await postToSheet(tx)
    tx.synced = true
    save()
    updateSyncStatus('資料已成功同步到 Google 試算表。')
    return true
  } catch(err){
    console.warn('GAS 同步失敗', err)
    const message = err && err.message
      ? `同步失敗：${err.message}。請確認 GAS URL 與試算表 ID 後再試一次。`
      : '同步失敗，請確認 GAS URL 與試算表 ID 後再試一次。'
    updateSyncStatus(message, true)
    return false
  }
}

async function syncAllUnsyncedTransactions(){
  if(!isGASEnabled()) return
  for(const tx of transactions.filter(t=>!t.synced)){
    const ok = await syncTransaction(tx)
    if(!ok) break
  }
}

function addTransaction(t){ t.synced = false; transactions.unshift(t); save(); render(); if(isGASEnabled()){ syncTransaction(t) } }
function removeTransaction(idx){ transactions.splice(idx,1); save(); render() }

function formatMoney(v){ return (v>=0?'+':'-') + Math.abs(v).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2}) }

function renderList(){
  const ul = $('#txList'); ul.innerHTML=''
  if(transactions.length === 0){
    ul.innerHTML = '<li><span class="muted">目前沒有交易紀錄。</span></li>'
    return
  }
  transactions.forEach((t,i)=>{
    const li = document.createElement('li')
    li.innerHTML = `<div class="tx-meta">
      <div><strong>${t.category}</strong></div>
      <div class="muted">${t.note||'無備註'}</div>
      <div class="muted">${new Date(t.created).toLocaleString()}</div>
    </div>
    <div>
      <div class="tx-amount ${t.amount >= 0 ? 'positive' : 'negative'}">${formatMoney(t.amount)}</div>
      <div><button data-idx="${i}" class="delBtn">刪除</button></div>
    </div>`
    ul.appendChild(li)
  })
  $all('.delBtn').forEach(b=>b.addEventListener('click',e=>removeTransaction(+e.target.dataset.idx)))
}

function summarize(type){
  const map = new Map()
  transactions.filter(t=>t.type===type).forEach(t=>{
    map.set(t.category, (map.get(t.category)||0) + Math.abs(t.amount))
  })
  return map
}

function drawPie(canvas, map){
  const ctx = canvas.getContext('2d'); const w = canvas.width; const h = canvas.height; const cx=w/2, cy=h/2, r=Math.min(w,h)/2 - 10
  ctx.clearRect(0,0,w,h)
  const entries = Array.from(map.entries())
  const total = entries.reduce((s,[,v])=>s+v,0)
  if(total===0){ ctx.fillStyle='#f3f4f6'; ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.fill(); return entries }
  let start= -Math.PI/2
  entries.forEach(([k,v],i)=>{
    const slice = v/total * Math.PI*2
    ctx.beginPath(); ctx.moveTo(cx,cy); ctx.arc(cx,cy,r,start,start+slice); ctx.closePath(); ctx.fillStyle = colors[i%colors.length]; ctx.fill(); start += slice
  })
  return entries
}

function renderLegend(container, entries){
  container.innerHTML = ''
  const total = entries.reduce((s,[,v])=>s+v,0)
  entries.forEach(([k,v],i)=>{
    const div = document.createElement('div'); div.className='item'
    div.innerHTML = `<span class="swatch" style="background:${colors[i%colors.length]}"></span> ${k} <span class="muted">${(v/total*100).toFixed(1)}% (${v.toFixed(2)})</span>`
    container.appendChild(div)
  })
}

function renderStats(){
  const income = transactions.filter(t=>t.type==='income').reduce((sum,t)=>sum+Math.abs(t.amount),0)
  const expense = transactions.filter(t=>t.type==='expense').reduce((sum,t)=>sum+Math.abs(t.amount),0)
  const balance = income - expense
  $('#incomeValue').textContent = `NT$ ${income.toLocaleString()}`
  $('#expenseValue').textContent = `NT$ ${expense.toLocaleString()}`
  $('#balanceValue').textContent = `NT$ ${balance.toLocaleString()}`
}

function render(){
  renderList()
  renderStats()
  const expenseMap = summarize('expense')
  const incomeMap = summarize('income')
  const eEntries = drawPie($('#expensePie'), expenseMap)
  renderLegend($('#expenseLegend'), eEntries)
  const iEntries = drawPie($('#incomePie'), incomeMap)
  renderLegend($('#incomeLegend'), iEntries)
  updateSyncStatus()
}

function openModal(type){
  $('#modalTitle').textContent = type==='expense' ? '新增支出' : '新增收入'
  $('#modal').classList.remove('hidden')
  const form = $('#txForm')
  form.dataset.type = type
  const categoryValue = form.category.value.trim()
  const noteValue = form.note.value.trim()
  form.amount.value = form.amount.value || ''
  form.category.value = categoryValue || ''
  form.note.value = noteValue || ''
}

function closeModal(){ $('#modal').classList.add('hidden') }

async function fillFromApi(){
  const statusEl = $('#apiStatus')
  if(statusEl){ statusEl.textContent = '正在從 API 取得建議資料…'; statusEl.style.color = '#2563eb' }
  try {
    const res = await fetch(API_ENDPOINT)
    if(!res.ok) throw new Error(`請求失敗：${res.status}`)
    const data = await res.json()
    const amount = Number(data.price || data.amount || data.value || 0)
    const suggestedAmount = Number.isFinite(amount) && amount > 0 ? amount : Math.round(Math.random()*100 + 50)
    const suggestedCategory = data.category || data.title || 'API 建議'
    const suggestedNote = `${data.title || data.name || '自動填入'}｜${data.description || '由外部 API 提供'}`
    const form = $('#txForm')
    form.amount.value = suggestedAmount.toFixed(2)
    form.category.value = suggestedCategory
    form.note.value = suggestedNote
    form.dataset.type = 'expense'
    if(statusEl){ statusEl.textContent = `已自動填入：${suggestedCategory} • NT$ ${suggestedAmount}`; statusEl.style.color = '#047857' }
  } catch(err){
    console.warn('API 自動填入失敗', err)
    if(statusEl){ statusEl.textContent = 'API 取得失敗，將使用空白表單。'; statusEl.style.color = '#b91c1c' }
  }
}

function saveConfigFromForm(){
  const url = $('#gasUrlInput')?.value || ''
  const sheetId = $('#sheetIdInput')?.value || ''
  saveConfig(url, sheetId)
  updateSyncStatus('設定已保存，請點擊同步按鈕測試連線。')
  if(isGASEnabled()){
    syncAllUnsyncedTransactions().catch(()=>{})
  }
}

function init(){
  load(); render();
  if(isGASEnabled()){
    syncAllUnsyncedTransactions().catch(()=>{})
  }
  $('#autoFillBtn').addEventListener('click',()=>fillFromApi())
  $('#saveConfigBtn').addEventListener('click',saveConfigFromForm)
  $('#addExpense').addEventListener('click',()=>openModal('expense'))
  $('#addIncome').addEventListener('click',()=>openModal('income'))
  $('#syncBtn')?.addEventListener('click',()=>syncAllUnsyncedTransactions().catch(()=>{}))
  $('#cancelBtn').addEventListener('click',closeModal)
  $('#txForm').addEventListener('submit',e=>{
    e.preventDefault(); const f = e.target; const type = f.dataset.type || 'expense'
    const amount = parseFloat(f.amount.value) || 0
    const category = f.category.value.trim() || (type==='expense'?'其他':'薪資')
    const note = f.note.value.trim()
    addTransaction({type,amount: type==='expense' ? -Math.abs(amount) : Math.abs(amount), category, note, created: Date.now()})
    closeModal()
  })
  fillFromApi().catch(()=>{})
}

window.addEventListener('DOMContentLoaded', init)
