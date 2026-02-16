/**
 * GESTOR DE REUNIONES DE ANCIANOS - LÓGICA CORE
 */

// 1. ESTADO DE LA APLICACIÓN (Persistencia con LocalStorage)
let state = {
    elapsedTime: 0,
    isRunning: false,
    agenda: JSON.parse(localStorage.getItem('agenda')) || [],
    decisiones: JSON.parse(localStorage.getItem('decisiones')) || [],
    eventos: JSON.parse(localStorage.getItem('eventos')) || []
};

let timerInterval;

// Selectores de UI
const timerDisplay = document.getElementById('timerDisplay');
const listaAgenda = document.getElementById('listaAgenda');
const listaDecisiones = document.getElementById('listaDecisiones');
const listaEventos = document.getElementById('listaEventos');

// --- 2. CRONÓMETRO ---
function updateTimerDisplay() {
    const totalSeconds = Math.floor(state.elapsedTime / 1000);
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    
    timerDisplay.textContent = 
        `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
    
    if (h >= 2) timerDisplay.style.color = 'var(--warning)';
}

function startTimer() {
    if (state.isRunning) return;
    state.isRunning = true;
    const startTime = Date.now() - state.elapsedTime;
    
    timerInterval = setInterval(() => {
        state.elapsedTime = Date.now() - startTime;
        updateTimerDisplay();
    }, 1000);
}

function stopTimer() {
    state.isRunning = false;
    clearInterval(timerInterval);
}

// --- 3. EXPORTACIÓN DE CALENDARIO (.ICS) ---
function downloadICS(ev) {
    const start = new Date(ev.fecha);
    const end = new Date(start.getTime() + ev.duracion * 60000);
    
    const fmt = (d) => d.toISOString().replace(/-|:|\.\d+/g, "");
    
    const icsContent = [
        "BEGIN:VCALENDAR", "VERSION:2.0", "BEGIN:VEVENT",
        `DTSTART:${fmt(start)}`, `DTEND:${fmt(end)}`,
        "SUMMARY:Reunión de Ancianos",
        `DESCRIPTION:${ev.notas}`, "LOCATION:Salón del Reino",
        "END:VEVENT", "END:VCALENDAR"
    ].join("\r\n");

    const blob = new Blob([icsContent], { type: "text/calendar" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "reunion_ancianos.ics";
    a.click();
}

// --- 4. GENERACIÓN DE PDF PROFESIONAL ---
async function exportToPDF() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    
    // Encabezado
    doc.setFontSize(18);
    doc.setTextColor(30, 41, 59);
    doc.text("ACTA DE REUNIÓN DE ANCIANOS", 105, 20, { align: "center" });
    
    doc.setFontSize(10);
    doc.text(`Fecha de emisión: ${new Date().toLocaleString()}`, 105, 28, { align: "center" });

    // Tabla Agenda
    doc.setFontSize(14);
    doc.text("1. Puntos de la Agenda", 14, 45);
    const agendaRows = state.agenda.map(a => [a.tema, a.ref, a.presentador]);
    doc.autoTable({
        startY: 50,
        head: [['Punto', 'Referencia', 'Presentador']],
        body: agendaRows.length ? agendaRows : [['Sin datos', '-', '-']],
        headStyles: { fillColor: [30, 41, 59] }
    });

    // Tabla Decisiones
    const lastY = doc.lastAutoTable.finalY + 15;
    doc.text("2. Decisiones y Seguimiento", 14, lastY);
    const decRows = state.decisiones.map(d => [d.texto, d.responsable]);
    doc.autoTable({
        startY: lastY + 5,
        head: [['Decisión / Acuerdo', 'Responsable']],
        body: decRows.length ? decRows : [['Sin decisiones registradas', '-']],
        headStyles: { fillColor: [22, 163, 74] }
    });

    doc.save(`Acta_Ancianos_${new Date().toLocaleDateString()}.pdf`);
}

// --- 5. COMPARTIR WHATSAPP ---
function shareWhatsApp() {
    let msg = `*🏛️ Resumen de Reunión de Ancianos*\n\n`;
    msg += `*Acuerdos tomados:*\n`;
    state.decisiones.forEach(d => msg += `✅ ${d.texto} (Resp: ${d.responsable})\n`);
    
    if(state.eventos.length > 0) {
        const p = state.eventos[state.eventos.length-1];
        msg += `\n*Próxima reunión:* ${new Date(p.fecha).toLocaleString()}`;
    }

    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
}

// --- 6. RENDERIZADO DE LISTAS (Seguridad XSS) ---
function render() {
    // Guardar estado
    localStorage.setItem('agenda', JSON.stringify(state.agenda));
    localStorage.setItem('decisiones', JSON.stringify(state.decisiones));
    localStorage.setItem('eventos', JSON.stringify(state.eventos));

    // Renderizar Agenda
    listaAgenda.innerHTML = '';
    state.agenda.forEach(item => {
        const li = document.createElement('li');
        li.innerHTML = `<div><strong></strong><br><small></small></div> <span class="badge"></span>`;
        li.querySelector('strong').textContent = item.tema;
        li.querySelector('small').textContent = item.ref;
        li.querySelector('.badge').textContent = item.presentador;
        listaAgenda.appendChild(li);
    });

    // Renderizar Decisiones
    listaDecisiones.innerHTML = '';
    state.decisiones.forEach(item => {
        const li = document.createElement('li');
        li.style.borderLeft = "4px solid var(--success)";
        li.innerHTML = `<span></span> <span class="badge" style="background:var(--success)"></span>`;
        li.querySelector('span').textContent = item.texto;
        li.querySelector('.badge').textContent = `👤 ${item.responsable}`;
        listaDecisiones.appendChild(li);
    });

    // Renderizar Próximas Reuniones
    listaEventos.innerHTML = '';
    state.eventos.forEach(ev => {
        const li = document.createElement('li');
        li.innerHTML = `<div><strong></strong><br><small></small></div> <button class="btn btn-outline btn-small">📥 ICS</button>`;
        li.querySelector('strong').textContent = new Date(ev.fecha).toLocaleString();
        li.querySelector('small').textContent = `${ev.duracion} min - ${ev.notas}`;
        li.querySelector('button').onclick = () => downloadICS(ev);
        listaEventos.appendChild(li);
    });
}

// --- 7. LISTENERS ---
document.getElementById('formSchedule').onsubmit = (e) => {
    e.preventDefault();
    state.eventos.push({
        fecha: document.getElementById('eventDate').value,
        duracion: document.getElementById('eventDuration').value,
        notas: document.getElementById('eventNotes').value
    });
    e.target.reset();
    render();
};

document.getElementById('formAgenda').onsubmit = (e) => {
    e.preventDefault();
    state.agenda.push({
        tema: document.getElementById('tema').value,
        ref: document.getElementById('ref').value,
        presentador: document.getElementById('presentador').value
    });
    e.target.reset();
    render();
};

document.getElementById('formDecision').onsubmit = (e) => {
    e.preventDefault();
    state.decisiones.push({
        texto: document.getElementById('decision').value,
        responsable: document.getElementById('responsable').value
    });
    e.target.reset();
    render();
};

document.getElementById('btnStart').onclick = startTimer;
document.getElementById('btnStop').onclick = stopTimer;
document.getElementById('btnReset').onclick = () => { stopTimer(); state.elapsedTime = 0; updateTimerDisplay(); };
document.getElementById('btnPDF').onclick = exportToPDF;
document.getElementById('btnWSP').onclick = shareWhatsApp;
document.getElementById('btnClearData').onclick = () => {
    if(confirm('¿Borrar todo?')) {
        state = { elapsedTime:0, isRunning:false, agenda:[], decisiones:[], eventos:[] };
        localStorage.clear();
        render();
        updateTimerDisplay();
    }
};

// Carga Inicial
render();
updateTimerDisplay();
