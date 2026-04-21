/* FIREBASE CLOUD SYNC DAEMON */
const firebaseConfig = {
  apiKey: "AIzaSyAbNa4sidoPZnyCsT2gftcVIJxkPyB8hu0",
  authDomain: "medicare-clinica.firebaseapp.com",
  projectId: "medicare-clinica",
  databaseURL: "https://medicare-clinica-default-rtdb.firebaseio.com",
  storageBucket: "medicare-clinica.firebasestorage.app",
  messagingSenderId: "568494556663",
  appId: "1:568494556663:web:5f828ac36d158337079af2"
};

try {
    firebase.initializeApp(firebaseConfig);
    window.db = firebase.database();
} catch(e) {
    console.error("Error inicializando Firebase", e);
}

// 1. Escuchar datos de la Nube (Download Mode)
let ignoreNextLocalWrite = false;

if (window.db) {
    window.db.ref('/').on('value', (snapshot) => {
        const data = snapshot.val();
        if(data) {
            ignoreNextLocalWrite = true;
            if(data.medicare_doctors) localStorage.setItem('medicare_doctors', JSON.stringify(data.medicare_doctors));
            if(data.medicare_patients) localStorage.setItem('medicare_patients', JSON.stringify(data.medicare_patients));
            if(data.medicare_appointments) localStorage.setItem('medicare_appointments', JSON.stringify(data.medicare_appointments));
            if(data.medicare_history) localStorage.setItem('medicare_history', JSON.stringify(data.medicare_history));
            if(data.medicare_specialties) localStorage.setItem('medicare_specialties', JSON.stringify(data.medicare_specialties));
            ignoreNextLocalWrite = false;
            
            // Re-renderizar si estamos logueados
            if(typeof renderRoleData === 'function' && window.currentRole) {
                renderRoleData();
            }
        }
    });

    // 2. Interceptar guardados locales y subirlos a la Nube (Upload Mode)
    const originalSetItem = localStorage.setItem;
    localStorage.setItem = function(key, value) {
        originalSetItem.apply(this, arguments);
        if(!ignoreNextLocalWrite && key.startsWith('medicare_')) {
            window.db.ref(key).set(JSON.parse(value)).catch(e => console.error(e));
        }
    };
}

const checkAndInitializeData = () => {
    if (!localStorage.getItem('medicare_specialties')) {
        const specialties = [
            { id: 's1', name: 'Cardiología' },
            { id: 's2', name: 'Pediatría' },
            { id: 's3', name: 'Medicina General' },
            { id: 's4', name: 'Odontología' }
        ];
        localStorage.setItem('medicare_specialties', JSON.stringify(specialties));
    }

    if (!localStorage.getItem('medicare_doctors')) {
        const doctors = [
            { id: 'd1', name: 'Dr. Roberto Sánchez', specialtyId: 's1', timePerSlot: 30 },
            { id: 'd2', name: 'Dra. María Elena', specialtyId: 's2', timePerSlot: 30 },
            { id: 'd3', name: 'Dr. Carlos Vega', specialtyId: 's3', timePerSlot: 20 },
            { id: 'd4', name: 'Dra. Ana López', specialtyId: 's4', timePerSlot: 60 }
        ];
        localStorage.setItem('medicare_doctors', JSON.stringify(doctors));
    }

    if (!localStorage.getItem('medicare_patients')) {
        const patients = [
            { id: 'p1', name: 'Juan Pérez', email: 'juan@demo.com' }
        ];
        localStorage.setItem('medicare_patients', JSON.stringify(patients));
    }

    if (!localStorage.getItem('medicare_appointments')) {
        localStorage.setItem('medicare_appointments', JSON.stringify([]));
    }
};

checkAndInitializeData();

// Seed de contraseñas de doctores sin alterar a los creados por admin
let storedDocs = JSON.parse(localStorage.getItem('medicare_doctors') || '[]');
let modifiedDocs = false;
storedDocs.forEach(d => {
    if (!d.username) {
        let generic = d.name.toLowerCase().replace(/[^a-zñáéíóú]/g, '');
        d.username = generic.substring(0, 9);
        d.password = '1234';
        modifiedDocs = true;
    }
    if(!d.price) {
        d.price = 45; // Default Consultation Price
        modifiedDocs = true;
    }
});
if (modifiedDocs) localStorage.setItem('medicare_doctors', JSON.stringify(storedDocs));

// Inyección de Dr. Rene Carbo solicitada por el usuario
if (!storedDocs.find(d => d.username === '0987654321' || d.id === '0987654321')) {
    storedDocs.push({
        id: '0987654321', // Usamos su cédula como ID interno también
        name: 'Dr. Rene Carbo',
        specialtyId: 's3', // Medicina General
        timePerSlot: 30,
        price: 40,
        username: '0987654321',
        password: 'rene'
    });
    localStorage.setItem('medicare_doctors', JSON.stringify(storedDocs));
}

// Seed de contraseñas para pacientes existentes
let storedPats = JSON.parse(localStorage.getItem('medicare_patients') || '[]');
let modifiedPats = false;
storedPats.forEach(p => {
    if (!p.username) {
        p.username = p.cedula || p.id;
        // La contraseña por default será su primer nombre + ultimos 4 digitos / O solo 1234
        let primerNombre = p.name ? p.name.split(' ')[0].toLowerCase() : 'paciente';
        let cuatroDigitos = p.cedula ? p.cedula.substring(0,4) : '1234';
        p.password = primerNombre + cuatroDigitos;
        modifiedPats = true;
    }
});
if (modifiedPats) localStorage.setItem('medicare_patients', JSON.stringify(storedPats));

lucide.createIcons();

let currentPatientId = null;
let currentRole = 'patient'; 

let bookingState = { specialtyId: null, doctorId: null, date: null, time: null, reason: '', editingId: null, patientId: null, attachment: null, payment: null };

window.loginMode = 'login'; // login or register

window.selectRoleRoute = (role) => {
    document.getElementById('view-role-selection').classList.add('hidden');
    document.getElementById('view-role-selection').classList.remove('active');
    
    if(role === 'patient') {
        document.getElementById('view-auth-patient').classList.remove('hidden');
        document.getElementById('view-auth-patient').classList.add('active');
        window.loginMode = 'login';
        window.toggleLoginMode(); // set to login mode properly
        window.toggleLoginMode(); 
    } else if(role === 'doctor') {
        document.getElementById('view-auth-doctor').classList.remove('hidden');
        document.getElementById('view-auth-doctor').classList.add('active');
    } else if(role === 'admin') {
        document.getElementById('view-auth-admin').classList.remove('hidden');
        document.getElementById('view-auth-admin').classList.add('active');
    }
    lucide.createIcons();
};

window.returnToRoles = () => {
    ['view-auth-patient', 'view-auth-doctor', 'view-auth-admin'].forEach(id => {
        document.getElementById(id).classList.add('hidden');
        document.getElementById(id).classList.remove('active');
    });
    document.getElementById('view-role-selection').classList.remove('hidden');
    document.getElementById('view-role-selection').classList.add('active');
    
    document.getElementById('auth-form-patient').reset();
    document.getElementById('auth-form-doctor').reset();
    document.getElementById('auth-form-admin').reset();
};

window.toggleLoginMode = () => {
    window.loginMode = window.loginMode === 'login' ? 'register' : 'login';
    const cInput = document.getElementById('auth-patient-cedula');
    const nInput = document.getElementById('auth-patient-password');
    
    if (window.loginMode === 'login') {
        document.getElementById('auth-patient-title').textContent = 'Iniciar Sesión';
        document.getElementById('auth-patient-subtitle').textContent = 'Ingresa tu usuario y contraseña.';
        document.getElementById('lbl-auth-patient-cedula').textContent = 'Cédula o Usuario:';
        document.getElementById('lbl-auth-patient-password').textContent = 'Contraseña:';
        cInput.placeholder = 'Tu usuario (ej. 0706252491)';
        cInput.removeAttribute('maxlength');
        cInput.removeAttribute('minlength');
        cInput.removeAttribute('pattern');
        cInput.removeAttribute('title');
        
        nInput.type = 'password';
        nInput.placeholder = '••••••••';
        nInput.removeAttribute('pattern');
        nInput.removeAttribute('title');
        
        document.getElementById('btn-submit-auth-patient').textContent = 'Ingresar al Sistema';
        document.getElementById('btn-toggle-login').innerHTML = '¿Eres Paciente Nuevo? Regístrate Aquí';
    } else {
        document.getElementById('auth-patient-title').textContent = 'Registro de Pacientes';
        document.getElementById('auth-patient-subtitle').textContent = 'Ingresa datos básicos para crear tu cuenta.';
        document.getElementById('lbl-auth-patient-cedula').textContent = 'Número de Cédula (10 dígitos):';
        document.getElementById('lbl-auth-patient-password').textContent = 'Nombres Completos:';
        
        cInput.placeholder = 'Ej. 1700000000';
        cInput.maxLength = 10;
        cInput.minLength = 10;
        cInput.pattern = "\\d{10}";
        cInput.title = "Debe contener exactamente 10 números";
        
        nInput.type = 'text';
        nInput.placeholder = 'Tus nombres y apellidos';
        nInput.pattern = "^[a-zA-ZáéíóúÁÉÍÓÚñÑ\\s]{3,}$";
        nInput.title = "Solo letras y espacios (mínimo 3 caracteres)";
        
        document.getElementById('btn-submit-auth-patient').textContent = 'Crear mi Cuenta';
        document.getElementById('btn-toggle-login').innerHTML = '¿Ya tienes cuenta? Inicia sesión aquí';
    }
    cInput.value = '';
    nInput.value = '';
    cInput.value = '';
    nInput.value = '';
};

document.getElementById('booking-payment').addEventListener('change', function(e) {
    bookingState.payment = e.target.value;
    checkBookingForm();
});

document.getElementById('booking-attachment').addEventListener('change', async function(e) {
    const file = e.target.files[0];
    const statusLabel = document.getElementById('attachment-status');
    const btnConfirm = document.getElementById('btn-confirm-booking');
    if(!file) {
        bookingState.attachment = null;
        statusLabel.textContent = '';
        return;
    }
    
    // Si tenemos credenciales SaaS (Cloudinary), saltamos la base local.
    if(window.CLOUD_CONFIG && window.CLOUD_CONFIG.CLOUDINARY_URL && window.CLOUD_CONFIG.CLOUDINARY_PRESET) {
        statusLabel.textContent = '☁️ Subiendo imagen al servidor médico...';
        btnConfirm.disabled = true;
        
        const form = new FormData();
        form.append('file', file);
        form.append('upload_preset', window.CLOUD_CONFIG.CLOUDINARY_PRESET);
        
        try {
            const res = await fetch(window.CLOUD_CONFIG.CLOUDINARY_URL, { method: 'POST', body: form });
            const data = await res.json();
            if(data.secure_url) {
                bookingState.attachment = data.secure_url;
                statusLabel.textContent = '✅ Fotografía sincronizada en la Nube correctamente.';
            } else { throw new Error('Bad URL'); }
        } catch(err) {
            statusLabel.textContent = '❌ Error sincronizando en la nube. Revisa las llaves API.';
        }
        btnConfirm.disabled = false;
        return;
    }
    
    // FALLBACK: Si las llaves API están vacías, usamos almacenamiento Local.
    statusLabel.textContent = 'Comprimiendo imagen de forma local...';
    
    const reader = new FileReader();
    reader.onload = function(event) {
        const img = new Image();
        img.onload = function() {
            const canvas = document.createElement('canvas');
            const MAX_WIDTH = 800;
            const MAX_HEIGHT = 800;
            let width = img.width;
            let height = img.height;

            if (width > height) {
                if (width > MAX_WIDTH) { height *= MAX_WIDTH / width; width = MAX_WIDTH; }
            } else {
                if (height > MAX_HEIGHT) { width *= MAX_HEIGHT / height; height = MAX_HEIGHT; }
            }
            
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);
            
            bookingState.attachment = canvas.toDataURL('image/jpeg', 0.6); 
            statusLabel.textContent = '¡Imagen adjuntada localmente con éxito!';
        }
        img.src = event.target.result;
    }
    reader.readAsDataURL(file);
});

window.viewAttachment = (id) => {
    let apps = JSON.parse(localStorage.getItem('medicare_appointments'));
    const app = apps.find(a => a.id === id);
    if(app && app.attachment) {
        document.getElementById('attachment-img').src = app.attachment;
        document.getElementById('attachment-modal').classList.remove('hidden');
    }
};

window.logout = () => {
    currentPatientId = null;
    document.getElementById('main-nav').style.display = 'none';
    document.getElementById('auth-cedula').value = '';
    document.getElementById('auth-name').value = '';
    toggleView('role-selection');
};

const generateGoogleCalendarUrl = (app, doctor) => {
    const [year, month, day] = app.date.split('-');
    const [hours, minutes] = app.time.split(':');
    const startDate = new Date(year, month - 1, day, hours, minutes);
    const endDate = new Date(startDate.getTime() + doctor.timePerSlot * 60000);
    const formatDate = (d) => d.getFullYear().toString() + (d.getMonth() + 1).toString().padStart(2, '0') + d.getDate().toString().padStart(2, '0') + 'T' + d.getHours().toString().padStart(2, '0') + d.getMinutes().toString().padStart(2, '0') + '00';
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent('Cita Médica con ' + doctor.name)}&dates=${formatDate(startDate)}/${formatDate(endDate)}&details=${encodeURIComponent('Motivo de consulta: ' + app.reason)}&location=MediCare+Clinic`;
};

const toggleView = (viewId) => {
    document.querySelectorAll('.view-section').forEach(el => el.classList.add('hidden'));
    document.getElementById(`view-${viewId}`).classList.remove('hidden');
};

const switchRole = (role) => {
    currentRole = role;
    document.querySelectorAll('.role-switcher button').forEach(btn => btn.classList.remove('active'));
    document.getElementById(`btn-role-${role}`).classList.add('active');
    
    if(role === 'patient') document.getElementById('current-user-name').textContent = 'Juan Pérez';
    if(role === 'doctor') document.getElementById('current-user-name').textContent = 'Dr. Roberto Sánchez';
    if(role === 'admin') document.getElementById('current-user-name').textContent = 'Administrador Global';

    toggleView(role);
    renderRoleData();
};

const renderRoleData = () => {
    const apps = JSON.parse(localStorage.getItem('medicare_appointments'));
    const doctors = JSON.parse(localStorage.getItem('medicare_doctors'));
    const patients = JSON.parse(localStorage.getItem('medicare_patients'));
    const specialties = JSON.parse(localStorage.getItem('medicare_specialties'));

    if (currentRole === 'patient') {
        const myApps = apps.filter(a => a.patientId === currentPatientId).reverse();
        const upcoming = document.getElementById('patient-upcoming-appointments');
        const history = document.getElementById('patient-history-appointments');
        upcoming.innerHTML = '';
        history.innerHTML = '';
        
        const now = new Date();
        myApps.forEach(app => {
            const doc = doctors.find(d => d.id === app.doctorId);
            const appDate = new Date(`${app.date}T${app.time}`);
            const isConfirmed = app.status === 'Confirmada';
            
            let googleBtn = '';
            if (isConfirmed && appDate >= now) {
                const gCalUrl = generateGoogleCalendarUrl(app, doc);
                googleBtn = `<a href="${gCalUrl}" target="_blank" class="btn-small btn-google"><i data-lucide="calendar-plus"></i>Añadir a Google</a>`;
            }
            
            const attachmentBtn = app.attachment ? `<button class="btn-small" style="background:#0D9488" onclick="viewAttachment('${app.id}')"><i data-lucide="image" style="width:14px;height:14px"></i> Foto</button>` : '';

            const html = `
                <div class="appointment-card">
                    <div class="app-info">
                        <h4>${doc.name} <span style="font-size: 0.8rem; font-weight: normal; color: var(--text-muted);">(${specialties.find(s=>s.id === doc.specialtyId)?.name || 'Especialista'})</span></h4>
                        <p><i data-lucide="calendar"></i> ${app.date} a las ${app.time}</p>
                        <p style="margin-top:4px;"><a href="https://maps.google.com/?q=Milagro,+Ecuador" target="_blank" style="color:var(--primary-blue);text-decoration:none;font-size:0.9rem" onmouseover="this.style.textDecoration='underline'" onmouseout="this.style.textDecoration='none'"><i data-lucide="map-pin" style="width:14px;vertical-align:-3px;"></i> Clínica MediCare Sede Milagro (Ver mapa)</a></p>
                        <p style="margin-top:5px; color:var(--primary-teal); font-weight:600;"><i data-lucide="credit-card" style="width:14px;height:14px;vertical-align:middle;margin-right:4px;"></i> Total a Pagar: $${app.price || 45}.00 (${app.paymentMethod || 'Efectivo'})</p>
                        <small style="color:var(--text-muted); display:block; margin-top:8px;">Agendada el: ${new Date(parseInt(app.id.split('-')[1])).toLocaleString('es-ES', {dateStyle:'short', timeStyle:'short'})}</small>
                    </div>
                    <div class="app-actions" style="text-align: right; display: flex; flex-direction: column; align-items: flex-end; gap: 0.5rem;">
                        <span class="app-status status-${app.status.toLowerCase()}">${app.status}</span>
                        ${googleBtn}
                        <div style="display: flex; gap: 0.5rem; flex-wrap:wrap;">
                            ${attachmentBtn}
                            ${isConfirmed ? `<button class="btn-small" style="background:#1E293B" onclick="printTicket('${app.id}')"><i data-lucide="printer" style="width:14px;height:14px"></i> Ticket</button>` : ''}
                            <button class="btn-small" onclick="editApp('${app.id}')"><i data-lucide="calendar" style="width:16px;height:16px"></i> ${app.status === 'Cancelada' ? 'Reagendar' : 'Editar'}</button>
                            ${isConfirmed ? `<button class="btn-small btn-danger" onclick="updateAppStatus('${app.id}', 'Cancelada')"><i data-lucide="trash-2" style="width:16px;height:16px"></i> Cancelar</button>` : ''}
                        </div>
                    </div>
                </div>
            `;
            if (appDate >= now && app.status !== 'Cancelada' && app.status !== 'Completada') {
                upcoming.innerHTML += html;
            } else {
                history.innerHTML += html;
            }
        });
        
        if(!upcoming.innerHTML) upcoming.innerHTML = '<p style="color:var(--text-muted)">No tienes citas próximas.</p>';
        if(!history.innerHTML) history.innerHTML = '<p style="color:var(--text-muted)">No hay historial.</p>';
    }

    if (currentRole === 'doctor') {
        const myApps = apps.filter(a => a.doctorId === currentPatientId).sort((a,b) => a.date.localeCompare(b.date));
        const tbody = document.querySelector('#doctor-appointments-table tbody');
        tbody.innerHTML = '';
        
        // Calculate Doctor Finances
        let docCash = 0;
        let docCard = 0;
        
        myApps.forEach(app => {
            if(app.status === 'Confirmada' || app.status === 'Completada') {
                const amount = parseInt(app.price || 40);
                if (app.paymentMethod === 'Efectivo') docCash += amount;
                else docCard += amount;
            }
            
            const pat = patients.find(p => p.id === app.patientId);
            tbody.innerHTML += `
                <tr>
                    <td>${pat.name}</td>
                    <td>${app.date} <br/> <strong>${app.time}</strong></td>
                    <td>${app.reason}<br/>
                        <small style="color:var(--primary-teal);font-weight:bold">$${app.price || 40}.00 (${app.paymentMethod || 'Efectivo'})</small><br/>
                        <small style="color:var(--text-muted)">Creado: ${new Date(parseInt(app.id.split('-')[1])).toLocaleString('es-ES', {dateStyle:'short', timeStyle:'short'})}</small>
                    </td>
                    <td><span class="app-status status-${app.status.toLowerCase()}">${app.status}</span></td>
                    <td>
                        <div style="display:flex;gap:0.5rem; flex-wrap:wrap;">
                            ${app.attachment ? `<button class="btn-small" style="background:#0D9488" onclick="viewAttachment('${app.id}')"><i data-lucide="image" style="width:14px;height:14px"></i> Foto</button>` : ''}
                            <button class="btn-small" style="background:#8B5CF6;" onclick="window.openHistoryModal('${pat.id}')"><i data-lucide="file-text" style="width:14px;height:14px"></i> Historial</button>
                            ${app.status === 'Confirmada' ? `<button class="btn-small" onclick="updateAppStatus('${app.id}', 'Completada')">Completar</button>` : ''}
                        </div>
                    </td>
                </tr>
            `;
        });
        if(myApps.length===0) tbody.innerHTML = '<tr><td colspan="5">No hay citas programadas.</td></tr>';
        
        document.getElementById('doc-stat-cash').textContent = '$' + docCash.toFixed(2);
        document.getElementById('doc-stat-card').textContent = '$' + docCard.toFixed(2);
        document.getElementById('doc-stat-month').textContent = '$' + (docCash + docCard).toFixed(2);
        
        // Hydrate config modal
        const dInfo = doctors.find(d => d.id === currentPatientId);
        if(dInfo) {
            document.getElementById('doc-bio').value = dInfo.bio || '';
            document.getElementById('doc-profile-preview').src = dInfo.photo || 'https://via.placeholder.com/150?text=Foto';
            renderDoctorVacations(dInfo);
        }
    }

    if (currentRole === 'admin') {
        document.getElementById('stat-patients').textContent = patients.length;
        document.getElementById('stat-doctors').textContent = doctors.length;
        document.getElementById('stat-appointments').textContent = apps.length;

        const tbodyPats = document.querySelector('#admin-patients-table tbody');
        tbodyPats.innerHTML = '';
        patients.forEach(p => {
            tbodyPats.innerHTML += `
                <tr>
                    <td>${p.cedula}</td>
                    <td>${p.name}</td>
                    <td><button class="btn-small" onclick="adminFastEdit('patient', '${p.id}')"><i data-lucide="edit-3" style="width:14px;height:14px"></i> Editar</button></td>
                </tr>
            `;
        });

        const tbodyDocs = document.querySelector('#admin-doctors-table tbody');
        tbodyDocs.innerHTML = '';
        doctors.forEach(d => {
            tbodyDocs.innerHTML += `
                <tr>
                    <td>${d.name}</td>
                    <td><strong>$${d.price}.00</strong></td>
                    <td>${d.timePerSlot} min</td>
                    <td><button class="btn-small" onclick="adminFastEdit('doctor', '${d.id}')"><i data-lucide="edit-3" style="width:14px;height:14px"></i> Editar</button></td>
                </tr>
            `;
        });

        const tbody = document.querySelector('#admin-appointments-table tbody');
        tbody.innerHTML = '';
        apps.forEach(app => {
            const pat = patients.find(p => p.id === app.patientId);
            const doc = doctors.find(d => d.id === app.doctorId);
            tbody.innerHTML += `
                <tr>
                    <td>${pat ? pat.name : 'Desc'}</td>
                    <td>${doc ? doc.name : 'Desc'}<br/><small style="color:var(--text-muted)">${specialties.find(s=>s.id === doc?.specialtyId)?.name || ''}</small></td>
                    <td>
                        ${app.date} ${app.time}<br/>
                        <small style="color:var(--primary-teal);font-weight:bold">$${app.price || 40}.00 (${app.paymentMethod || 'Efectivo'})</small><br/>
                        <small style="color:#aaa;">Reservado: ${new Date(parseInt(app.id.split('-')[1])).toLocaleString('es-ES', {dateStyle:'short', timeStyle:'short'})}</small>
                    </td>
                    <td><span class="app-status status-${app.status.toLowerCase()}">${app.status}</span></td>
                    <td>
                        <div style="display: flex; gap: 0.5rem; justify-content: flex-start; flex-wrap:wrap;">
                            ${app.attachment ? `<button class="btn-small" style="background:#0D9488" onclick="viewAttachment('${app.id}')"><i data-lucide="image" style="width:14px;height:14px"></i> Foto</button>` : ''}
                            ${app.status === 'Confirmada' ? `<button class="btn-small" style="background:#1E293B" onclick="printTicket('${app.id}')"><i data-lucide="printer" style="width:14px;height:14px"></i> Comprobante</button>` : ''}
                            <button class="btn-small" onclick="editApp('${app.id}')"><i data-lucide="calendar" style="width:14px;height:14px"></i> ${app.status === 'Cancelada' ? 'Reagendar' : 'Editar'}</button>
                            ${app.status === 'Confirmada' ? `<button class="btn-small btn-danger" onclick="updateAppStatus('${app.id}', 'Cancelada')"><i data-lucide="trash-2" style="width:14px;height:14px"></i> Cancelar</button>` : ''}
                        </div>
                    </td>
                </tr>
            `;
        });
        if(apps.length===0) tbody.innerHTML = '<tr><td colspan="5">No hay citas en el sistema.</td></tr>';

        // CALCULATE FINANCES
        let totalCash = 0;
        let totalCard = 0;
        apps.forEach(app => {
            if(app.status === 'Confirmada' || app.status === 'Completada') {
                const amount = parseInt(app.price || 40);
                if (app.paymentMethod === 'Efectivo') totalCash += amount;
                else totalCard += amount;
            }
        });
        document.getElementById('stat-finance-cash').textContent = '$' + totalCash.toFixed(2);
        document.getElementById('stat-finance-card').textContent = '$' + totalCard.toFixed(2);
        document.getElementById('stat-finance-month').textContent = '$' + (totalCash + totalCard).toFixed(2);
    }

    lucide.createIcons();
};

window.adminFastEdit = (type, id) => {
    if(type === 'patient') {
        let list = JSON.parse(localStorage.getItem('medicare_patients') || '[]');
        let idx = list.findIndex(x => x.id === id);
        let newName = prompt('Ingresa el nuevo nombre del paciente:', list[idx].name);
        if(newName && newName.trim().length > 2) {
            list[idx].name = newName.trim();
            localStorage.setItem('medicare_patients', JSON.stringify(list));
            renderRoleData();
            showToast('Paciente actualizado correctamente.');
        }
    } else if(type === 'doctor') {
        let list = JSON.parse(localStorage.getItem('medicare_doctors') || '[]');
        let idx = list.findIndex(x => x.id === id);
        let newName = prompt('Ingresa el nuevo nombre del médico:', list[idx].name);
        if(newName && newName.trim().length > 2) {
            list[idx].name = newName.trim();
            
            let newPrice = prompt(`¿Cuánto va a cobrar el ${newName}? (en dólares):`, list[idx].price || 45);
            if(newPrice && parseFloat(newPrice) > 0) {
                list[idx].price = parseFloat(newPrice);
            }

            let newTime = prompt('Tiempo promedio por consulta (minutos):', list[idx].timePerSlot);
            if(newTime && parseInt(newTime) > 0) {
                list[idx].timePerSlot = parseInt(newTime);
            }
            
            localStorage.setItem('medicare_doctors', JSON.stringify(list));
            renderRoleData();
            showToast('Médico y tarifas actualizados correctamente.');
        }
    }
};

window.updateAppStatus = (id, newStatus) => {
    let apps = JSON.parse(localStorage.getItem('medicare_appointments'));
    const idx = apps.findIndex(a => a.id === id);
    if(idx !== -1) {
        apps[idx].status = newStatus;
        localStorage.setItem('medicare_appointments', JSON.stringify(apps));
        renderRoleData();
        showToast(`Cita marcada como ${newStatus}`);
    }
}

window.editApp = (id) => {
    const apps = JSON.parse(localStorage.getItem('medicare_appointments'));
    const appToEdit = apps.find(a => a.id === id);
    if(!appToEdit) return;

    const docs = JSON.parse(localStorage.getItem('medicare_doctors'));
    const doc = docs.find(d => d.id === appToEdit.doctorId);

    bookingState = {
        specialtyId: doc.specialtyId,
        doctorId: doc.id,
        date: appToEdit.date,
        time: appToEdit.time,
        reason: appToEdit.reason,
        editingId: appToEdit.id,
        patientId: appToEdit.patientId,
        attachment: appToEdit.attachment || null,
        payment: appToEdit.paymentMethod || null
    };

    document.getElementById('booking-price-display').textContent = `$${appToEdit.price || 40}.00`;
    document.getElementById('booking-payment').value = appToEdit.paymentMethod || '';
    
    document.getElementById('booking-date').setAttribute('min', new Date().toISOString().split('T')[0]);

    document.getElementById('booking-modal').classList.remove('hidden');
    document.getElementById('btn-confirm-booking').textContent = "Guardar Cambios";
    document.getElementById('attachment-status').textContent = bookingState.attachment ? 'Ya hay una evidencia fotográfica en esta cita.' : '';
    document.getElementById('booking-date').value = appToEdit.date;
    document.getElementById('booking-reason').value = appToEdit.reason;
    document.getElementById('btn-confirm-booking').disabled = false;
    document.getElementById('btn-confirm-booking').textContent = "Guardar Cambios";

    goToStep(3);
    generateTimeSlots(appToEdit.date);
};

window.openBookingModal = () => {
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('booking-date').setAttribute('min', today);
    document.getElementById('booking-modal').classList.remove('hidden');
    goToStep(1);
    loadSpecialties();
};

window.closeBookingModal = () => {
    document.getElementById('booking-modal').classList.add('hidden');
    bookingState = { specialtyId: null, doctorId: null, date: null, time: null, reason: '', editingId: null, patientId: null, attachment: null, payment: null };
    document.getElementById('btn-confirm-booking').textContent = "Confirmar Cita";
    document.getElementById('booking-attachment').value = '';
    document.getElementById('attachment-status').textContent = '';
    document.getElementById('booking-payment').value = '';
};

window.goToStep = (step) => {
    document.querySelectorAll('.booking-step').forEach(el => el.classList.add('hidden'));
    document.getElementById(`step-${step}`).classList.remove('hidden');
    
    document.querySelectorAll('.step').forEach((el, index) => {
        if(index+1 === step) el.classList.add('active');
        else el.classList.remove('active');
    });
};

const loadSpecialties = () => {
    const specs = JSON.parse(localStorage.getItem('medicare_specialties'));
    const container = document.getElementById('specialty-list');
    container.innerHTML = '';
    specs.forEach(s => {
        const div = document.createElement('div');
        div.className = 'specialty-card';
        div.innerHTML = `<h3>${s.name}</h3>`;
        div.onclick = () => {
            bookingState.specialtyId = s.id;
            loadDoctors(s.id);
            goToStep(2);
        };
        container.appendChild(div);
    });
};

const loadDoctors = (specId) => {
    const docs = JSON.parse(localStorage.getItem('medicare_doctors')).filter(d => d.specialtyId === specId);
    const container = document.getElementById('doctor-list');
    container.innerHTML = '';
    
    if(docs.length === 0){
       container.innerHTML = '<p>No hay médicos para esta especialidad.</p>';
       return;
    }

    docs.forEach(d => {
        const div = document.createElement('div');
        div.className = 'doctor-card';
        div.innerHTML = `
            <div style="display:flex; gap:15px; align-items:center; width:100%;">
                <img src="${d.photo || 'https://via.placeholder.com/150?text=Foto'}" style="width:60px; height:60px; object-fit:cover; border-radius:50%; border:2px solid #E2E8F0;">
                <div style="flex:1;">
                    <h3 style="margin-bottom:0.2rem; color: #1E293B;">${d.name}</h3>
                    <p class="text-muted" style="display:flex;align-items:center;gap:4px; margin-bottom:0.3rem;"><i data-lucide="clock" style="width:16px;height:16px"></i> ${d.timePerSlot} min / consulta</p>
                    <p style="font-size:0.85rem; color:#64748B; font-style:italic;">"${d.bio || 'Especialista clínico local.'}"</p>
                </div>
            </div>
            <button class="btn-small" style="margin-top:10px; width:100%;">Seleccionar</button>
        `;
        div.onclick = () => {
            bookingState.doctorId = d.id;
            document.getElementById('booking-price-display').textContent = `$${d.price}.00`;
            document.getElementById('booking-date').value = '';
            document.getElementById('time-slots').innerHTML = '';
            document.getElementById('btn-confirm-booking').disabled = true;
            goToStep(3);
        };
        container.appendChild(div);
    });
    lucide.createIcons();
};

document.getElementById('booking-date').addEventListener('change', (e) => {
    const date = e.target.value;
    if(!date) return;
    const d = new Date(date + "T00:00:00");
    if (d.getDay() === 0 || d.getDay() === 6) {
        alert("No laboramos en fines de semana. Por favor elige de Lunes a Viernes.");
        e.target.value = '';
        return;
    }
    bookingState.date = date;
    generateTimeSlots(date);
});

const generateTimeSlots = (date) => {
    const apps = JSON.parse(localStorage.getItem('medicare_appointments'));
    const doctorApps = apps.filter(a => a.doctorId === bookingState.doctorId && a.date === date && a.status !== 'Cancelada');
    
    const container = document.getElementById('time-slots');
    container.innerHTML = '';
    const doc = JSON.parse(localStorage.getItem('medicare_doctors')).find(d => d.id === bookingState.doctorId);
    
    if(doc.unavailableDates && doc.unavailableDates.includes(date)) {
        container.innerHTML = '<p style="color:#DC2626; font-weight:bold; text-align:center;">El especialista no atiende en esta fecha (Día Libre / Vacaciones).</p>';
        return;
    }

    const interval = doc.timePerSlot;

    let currentTime = new Date(`2000-01-01T09:00:00`);
    const endTime = new Date(`2000-01-01T17:00:00`);
    let slotsGenerated = false;

    while(currentTime < endTime) {
        const hours = currentTime.getHours().toString().padStart(2, '0');
        const mins = currentTime.getMinutes().toString().padStart(2, '0');
        const timeStr = `${hours}:${mins}`;
        
        const isBooked = doctorApps.some(a => a.time === timeStr && a.id !== bookingState.editingId);
        
        const slot = document.createElement('div');
        slot.className = `time-slot ${isBooked ? 'disabled' : ''}`;
        slot.textContent = timeStr;
        
        if(timeStr === bookingState.time) slot.classList.add('selected');
        
        if(!isBooked) {
            slot.onclick = () => {
                document.querySelectorAll('.time-slot').forEach(el => el.classList.remove('selected'));
                slot.classList.add('selected');
                bookingState.time = timeStr;
                checkBookingForm();
            };
        }
        
        container.appendChild(slot);
        slotsGenerated = true;
        currentTime.setMinutes(currentTime.getMinutes() + interval);
    }

    if(!slotsGenerated) container.innerHTML = '<p>No hay disponibilidad este día.</p>';
};

function checkBookingForm() {
    const reason = document.getElementById('booking-reason').value.trim();
    bookingState.reason = reason;
    bookingState.payment = document.getElementById('booking-payment').value;
    const btn = document.getElementById('btn-confirm-booking');
    if(bookingState.date && bookingState.time && bookingState.reason.length > 3 && bookingState.payment) {
        btn.disabled = false;
    } else {
        btn.disabled = true;
    }
}

document.getElementById('booking-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if(!bookingState.time) return;
    
    bookingState.reason = document.getElementById('booking-reason').value;
    
    const doc = JSON.parse(localStorage.getItem('medicare_doctors')).find(d => d.id === bookingState.doctorId);

    const newApp = {
        id: 'APP-' + Date.now(),
        patientId: bookingState.editingId ? bookingState.patientId : currentPatientId,
        doctorId: bookingState.doctorId,
        date: bookingState.date,
        time: bookingState.time,
        reason: bookingState.reason,
        status: 'Confirmada',
        attachment: bookingState.attachment,
        paymentMethod: bookingState.payment,
        price: doc ? doc.price : 45
    };

    let apps = JSON.parse(localStorage.getItem('medicare_appointments'));
    const collision = apps.find(a => a.doctorId === newApp.doctorId && a.date === newApp.date && a.time === newApp.time && a.status !== 'Cancelada' && a.id !== bookingState.editingId);
    if(collision) {
        alert('Este horario acaba de ser tomado. Por favor elige otro.');
        generateTimeSlots(bookingState.date);
        return;
    }

    if(bookingState.editingId) {
        const idx = apps.findIndex(a => a.id === bookingState.editingId);
        apps[idx] = { ...apps[idx], date: newApp.date, time: newApp.time, reason: newApp.reason, paymentMethod: newApp.paymentMethod, status: 'Confirmada' };
        showToast('Cita reagendada/modificada exitosamente');
    } else {
        apps.push(newApp);
        showToast('Cita agendada exitosamente');
        
        let patientsList = JSON.parse(localStorage.getItem('medicare_patients') || '[]');
        let p = patientsList.find(pat => pat.id === currentPatientId);
        let msg = encodeURIComponent(`¡Hola Clínica MediCare! Acabo de agendar una nueva cita.\n\n👤 Paciente: ${p ? p.name : 'Desc'}\n👨‍⚕️ Especialista: ${doc ? doc.name : 'ND'}\n🗓️ Fecha: ${newApp.date} a las ${newApp.time}\n💳 Pago: ${newApp.paymentMethod}\n🏥 Costo: $${newApp.price || 45}.00\n\nPor favor confirmar recepción.`);
        window.open(`https://api.whatsapp.com/send?phone=593963949201&text=${msg}`, '_blank');
    }

    localStorage.setItem('medicare_appointments', JSON.stringify(apps));
    closeBookingModal();
    renderRoleData();
});

window.exportPatientsToExcel = () => {
    const patients = JSON.parse(localStorage.getItem('medicare_patients') || '[]');
    const apps = JSON.parse(localStorage.getItem('medicare_appointments') || '[]');
    const doctors = JSON.parse(localStorage.getItem('medicare_doctors') || '[]');
    
    if(patients.length === 0) {
        showToast('No hay datos para exportar.');
        return;
    }
    
    let csvContent = '\uFEFF'; 
    csvContent += 'CEDULA;NOMBRES COMPLETOS;DOCTOR ASIGNADO;FECHA Y HORA;ESTADO\n';
    
    patients.forEach(p => {
        const pApps = apps.filter(a => a.patientId === p.id);
        if(pApps.length === 0) {
           csvContent += `="${p.cedula}";"${p.name}";"(Sin asignar)";"-";"(Sin citas vigentes)"\n`; 
        } else {
           pApps.forEach(app => {
               const doc = doctors.find(d => d.id === app.doctorId);
               const docName = doc ? doc.name : 'Desconocido';
               csvContent += `="${p.cedula}";"${p.name}";"${docName}";"${app.date} a las ${app.time}";"${app.status}"\n`; 
           });
        }
    });
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "Pacientes_MediCare.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    showToast('Archivo Excel descargado exitosamente');
};

const showToast = (msg) => {
    const toast = document.getElementById('toast');
    toast.textContent = msg;
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 3000);
};

// --- PATIENT AUTH ---
document.getElementById('auth-form-patient').addEventListener('submit', (e) => {
    e.preventDefault();
    const val1 = document.getElementById('auth-patient-cedula').value.trim();
    const val2 = document.getElementById('auth-patient-password').value.trim();
    
    if (window.loginMode === 'register') {
        const cedula = val1;
        const name = val2;

        if(!/^\d{10}$/.test(cedula)) {
            showToast('Error: La cédula debe tener exactamente 10 números.');
            return;
        }
        if(name.length < 3 || !/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/.test(name)) {
            showToast('Error: Ingresa un nombre válido sin números ni símbolos.');
            return;
        }
        
        let patients = JSON.parse(localStorage.getItem('medicare_patients') || '[]');
        let patient = patients.find(p => p.cedula === cedula || p.id === cedula); 
        
        if(patient) {
            alert('Atención: Esta cédula ya está registrada. Por favor inicia sesión.');
            window.toggleLoginMode();
            return;
        }
        
        let customUsername = cedula;
        let customPassword = name.split(' ')[0].toLowerCase().concat(cedula.substring(0,4)); // Ej: juan1700

        patient = { 
            id: cedula, 
            cedula: cedula, 
            name: name, 
            email: cedula + '@demo.com',
            username: customUsername,
            password: customPassword
        };
        patients.push(patient);
        localStorage.setItem('medicare_patients', JSON.stringify(patients));
        
        alert(`¡Registro Exitoso, ${name}!\n\nHemos creado credenciales seguras usando tus datos.\nGuárdalas bien:\n\nUsuario: ${customUsername}\nContraseña: ${customPassword}`);
        
        window.toggleLoginMode();
        document.getElementById('auth-patient-cedula').value = customUsername;
        document.getElementById('auth-patient-password').value = customPassword;
        return;
    }

    if (window.loginMode === 'login') {
        const username = val1.toLowerCase();
        const password = val2;

        let patients = JSON.parse(localStorage.getItem('medicare_patients') || '[]');
        let patient = patients.find(p => p.username === username && p.password === password);
        
        if (patient) {
            currentPatientId = patient.id;
            currentRole = 'patient';
            document.getElementById('current-user-name').textContent = patient.name;
            document.getElementById('main-nav').style.display = 'flex';
            toggleView('patient');
            if(typeof renderRoleData === 'function') renderRoleData();
            showToast(`Bienvenido de nuevo, ${patient.name.split(' ')[0]}`);
            return;
        }

        showToast('Error: Usuario o contraseña incorrectos.');
        return;
    }
});

// --- DOCTOR AUTH ---
document.getElementById('auth-form-doctor').addEventListener('submit', (e) => {
    e.preventDefault();
    const val1 = document.getElementById('auth-doctor-user').value.trim();
    const val2 = document.getElementById('auth-doctor-pass').value.trim();
    const username = val1.toLowerCase();
    const password = val2;

    let docs = JSON.parse(localStorage.getItem('medicare_doctors') || '[]');
    let doctor = docs.find(d => d.username === username && d.password === password);
    if (doctor) {
        currentPatientId = doctor.id;
        currentRole = 'doctor';
        document.getElementById('current-user-name').textContent = doctor.name;
        document.getElementById('main-nav').style.display = 'flex';
        toggleView('doctor');
        if(typeof renderRoleData === 'function') renderRoleData();
        showToast(`Bienvenido al portal, ${doctor.name}`);
        return;
    }
    showToast('Credenciales Médicas incorrectas.');
});

// --- ADMIN AUTH ---
document.getElementById('auth-form-admin').addEventListener('submit', (e) => {
    e.preventDefault();
    const val1 = document.getElementById('auth-admin-user').value.trim();
    const val2 = document.getElementById('auth-admin-pass').value.trim();
    const username = val1.toLowerCase();
    const password = val2;

    if ((username === 'jonathan' && password === '0706252491') || (val1 === '0706252491' && val2.toLowerCase() === 'jonathan gonzalez')) {
        currentPatientId = 'admin';
        currentRole = 'admin';
        document.getElementById('current-user-name').textContent = 'Admin: Jonathan Gonzalez';
        document.getElementById('main-nav').style.display = 'flex';
        toggleView('admin');
        if(typeof renderRoleData === 'function') renderRoleData();
        showToast('Acceso Administrativo Concedido.');
        return;
    }
    showToast('Acceso Denegado. Contacte a soporte.');
});

window.exportBackupJSON = () => {
    const data = {
        appointments: JSON.parse(localStorage.getItem('medicare_appointments')),
        doctors: JSON.parse(localStorage.getItem('medicare_doctors')),
        patients: JSON.parse(localStorage.getItem('medicare_patients')),
        specialties: JSON.parse(localStorage.getItem('medicare_specialties'))
    };
    const blob = new Blob([JSON.stringify(data)], {type: "application/json"});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MediCare_Backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
};

window.importBackupJSON = (event) => {
    const file = event.target.files[0];
    if(!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target.result);
            if(data.appointments && data.patients && data.doctors) {
                localStorage.setItem('medicare_appointments', JSON.stringify(data.appointments));
                localStorage.setItem('medicare_doctors', JSON.stringify(data.doctors));
                localStorage.setItem('medicare_patients', JSON.stringify(data.patients));
                localStorage.setItem('medicare_specialties', JSON.stringify(data.specialties));
                renderRoleData();
                showToast('¡Sistema restaurado con éxito!');
                setTimeout(()=>location.reload(), 2000);
            } else {
                alert('Archivo JSON inválido.');
            }
        } catch(err) {
            alert('Error leyendo el respaldo.');
        }
    };
    reader.readAsText(file);
};

window.filterAdminCitas = () => {
    const term = document.getElementById('admin-search-citas').value.toLowerCase();
    const rows = document.querySelectorAll('#admin-appointments-table tbody tr');
    rows.forEach(row => {
        const text = row.innerText.toLowerCase();
        row.style.display = text.includes(term) ? '' : 'none';
    });
};

window.printTicket = (id) => {
    const apps = JSON.parse(localStorage.getItem('medicare_appointments'));
    const docList = JSON.parse(localStorage.getItem('medicare_doctors'));
    const patList = JSON.parse(localStorage.getItem('medicare_patients'));
    
    const app = apps.find(a => a.id === id);
    if(!app) return;
    const doctor = docList.find(d => d.id === app.doctorId);
    const patient = patList.find(p => p.id === app.patientId);

    const w = window.open('', '_blank');
    w.document.write(`
        <html>
            <head>
                <title>Comprobante de Cita - MediCare</title>
                <style>
                    body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 2rem; max-width: 350px; margin: 0 auto; border: 2px dashed #0D9488; border-radius: 8px; color: #333;}
                    h1 { color: #0D9488; text-align: center; margin-bottom:5px; font-size: 24px;}
                    p { font-size: 15px; margin: 8px 0;}
                    .divider { border-top: 1px solid #ddd; margin: 20px 0; }
                    .footer { text-align: center; font-size: 11px; color: #999; margin-top:30px;}
                </style>
            </head>
            <body>
                <h1>Clínica MediCare</h1>
                <p style="text-align:center; font-size:12px; margin-top:0;">Sede Central - Milagro, Ecuador</p>
                <div class="divider"></div>
                <p><strong>Paciente:</strong> ${patient ? patient.name : 'NR'}</p>
                <p><strong>Médico:</strong> ${doctor ? doctor.name : 'NR'}</p>
                <p><strong>Fecha/Hora:</strong> ${app.date} a las ${app.time}</p>
                <p><strong>Costo:</strong> $${app.price || 45}.00 (${app.paymentMethod})</p>
                <p><strong>Motivo:</strong> ${app.reason}</p>
                <div class="divider"></div>
                <p style="text-align:center; font-weight:bold;">¡Le esperamos!</p>
                <div class="footer">ID: ${app.id}<br>Impresión: ${new Date().toLocaleString()}</div>
                <script>
                    window.onload = () => { window.print(); }
                </script>
            </body>
        </html>
    `);
    w.document.close();
};

/* ==============================================================
   MÓDULO V3: HISTORIAL MÉDICO & SAAS CONFIG
============================================================== */

window.CLOUD_CONFIG = {
    // Cuando crees tus cuentas, pega los enlaces aquí:
    FIREBASE_DB_URL: "",         // ej: "https://medicare-tu-id-default-rtdb.firebaseio.com/medicare_data.json"
    CLOUDINARY_URL: "",          // ej: "https://api.cloudinary.com/v1_1/tu-cloud/image/upload"
    CLOUDINARY_PRESET: ""        // ej: "medicare_preset"
};

// Historial Médico
window.openHistoryModal = (patientId) => {
    document.getElementById('history-patient-id').value = patientId;
    renderHistoryContent(patientId);
    document.getElementById('history-modal').classList.remove('hidden');
};

const renderHistoryContent = (patientId) => {
    let histories = JSON.parse(localStorage.getItem('medicare_history') || '[]');
    let myHist = histories.filter(h => h.patientId === patientId).sort((a,b) => b.timestamp - a.timestamp);
    
    let container = document.getElementById('history-content');
    container.innerHTML = '';
    
    if(myHist.length === 0) {
        container.innerHTML = '<p style="color:#64748B; text-align:center;">El paciente no tiene evoluciones previas registradas.</p>';
        return;
    }
    
    myHist.forEach(record => {
        let d = new Date(record.timestamp).toLocaleString('es-ES');
        container.innerHTML += `
            <div style="background:white; padding:10px; border-radius:6px; margin-bottom:10px; box-shadow:0 1px 3px rgba(0,0,0,0.1);">
                <div style="display:flex; justify-content:space-between; border-bottom:1px solid #eee; padding-bottom:5px; margin-bottom:5px;">
                    <span style="font-size:0.8rem; color:#64748B;">🗓️ ${d}</span>
                    <span style="font-size:0.8rem; color:#64748B;">Doctor ID: ${record.doctorId || 'N/A'}</span>
                </div>
                <div style="display:flex; gap:15px; font-size:0.85rem; color:#333; margin-bottom:5px;">
                    <span><strong>TA:</strong> ${record.ta || 'N/R'}</span>
                    <span><strong>Peso:</strong> ${record.weight ? record.weight+' Kg' : 'N/R'}</span>
                </div>
                <p style="font-size:0.9rem; margin:5px 0;"><strong>Diagnóstico:</strong> ${record.diagnosis}</p>
                <div style="background:#F1F5F9; padding:8px; border-radius:4px; font-size:0.85rem; margin-top:5px;">
                    <strong>Rx:</strong> ${record.prescription || 'Ninguna'}
                </div>
            </div>
        `;
    });
};

document.getElementById('history-form').addEventListener('submit', (e) => {
    e.preventDefault();
    let histories = JSON.parse(localStorage.getItem('medicare_history') || '[]');
    let newRec = {
        id: 'HIST-' + Date.now(),
        patientId: document.getElementById('history-patient-id').value,
        doctorId: currentPatientId, 
        timestamp: Date.now(),
        ta: document.getElementById('history-ta').value,
        weight: document.getElementById('history-weight').value,
        diagnosis: document.getElementById('history-diag').value,
        prescription: document.getElementById('history-rx').value
    };
    histories.push(newRec);
    localStorage.setItem('medicare_history', JSON.stringify(histories));
    
    document.getElementById('history-ta').value = '';
    document.getElementById('history-weight').value = '';
    document.getElementById('history-diag').value = '';
    document.getElementById('history-rx').value = '';
    
    renderHistoryContent(newRec.patientId);
    showToast('Historial Médico guardado exitosamente.');
});

window.injectMedicine = (medText) => {
    const rx = document.getElementById('history-rx');
    rx.value = rx.value ? rx.value + '\n- ' + medText : '- ' + medText;
    rx.focus();
};

/* DOCTOR PROFILE CONFIGURATION */
let tempDoctorPhoto = null;

window.handleDocPhotoUpload = (e) => {
    const file = e.target.files[0];
    if(!file) return;
    
    document.getElementById('doc-photo-status').textContent = 'Procesando...';
    
    // Cloudinary Support
    if(window.CLOUD_CONFIG && window.CLOUD_CONFIG.CLOUDINARY_URL && window.CLOUD_CONFIG.CLOUDINARY_PRESET) {
        const form = new FormData();
        form.append('file', file);
        form.append('upload_preset', window.CLOUD_CONFIG.CLOUDINARY_PRESET);
        fetch(window.CLOUD_CONFIG.CLOUDINARY_URL, { method: 'POST', body: form })
            .then(res => res.json())
            .then(data => {
                if(data.secure_url) {
                    tempDoctorPhoto = data.secure_url;
                    document.getElementById('doc-profile-preview').src = tempDoctorPhoto;
                    document.getElementById('doc-photo-status').textContent = 'Subida a la Nube';
                }
            }).catch(e => {
                document.getElementById('doc-photo-status').textContent = 'Aviso: Fallo Cloud. Usando base local.';
                compressAndKeepDocPhoto(file);
            });
    } else {
        compressAndKeepDocPhoto(file);
    }
};

const compressAndKeepDocPhoto = (file) => {
    const reader = new FileReader();
    reader.onload = function(event) {
        const img = new Image();
        img.onload = function() {
            const canvas = document.createElement('canvas');
            const MAX_SIZE = 400; // Small size for fast loading
            let width = img.width;
            let height = img.height;
            if (width > height) { if (width > MAX_SIZE) { height *= MAX_SIZE / width; width = MAX_SIZE; } } 
            else { if (height > MAX_SIZE) { width *= MAX_SIZE / height; height = MAX_SIZE; } }
            canvas.width = width; canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);
            tempDoctorPhoto = canvas.toDataURL('image/jpeg', 0.6); 
            document.getElementById('doc-profile-preview').src = tempDoctorPhoto;
            document.getElementById('doc-photo-status').textContent = 'Comprimida localmente';
        }
        img.src = event.target.result;
    }
    reader.readAsDataURL(file);
};

window.renderDoctorVacations = (docInfo) => {
    const dates = docInfo.unavailableDates || [];
    const container = document.getElementById('doc-vacation-list');
    container.innerHTML = '';
    if(dates.length === 0) container.innerHTML = '<span style="color:#94A3B8; font-size:0.8rem;">No hay fechas registradas.</span>';
    
    dates.forEach(d => {
        container.innerHTML += `
            <span style="background:#FEE2E2; color:#DC2626; border:1px solid #F87171; padding:4px 8px; border-radius:12px; font-size:0.8rem; display:flex; align-items:center; gap:5px;">
                ${d} <i data-lucide="x-circle" style="width:14px; cursor:pointer;" onclick="removeDoctorVacation('${d}')"></i>
            </span>
        `;
    });
    lucide.createIcons();
};

window.addDoctorVacation = () => {
    const dp = document.getElementById('doc-vacation-date').value;
    if(!dp) return;
    
    let docs = JSON.parse(localStorage.getItem('medicare_doctors') || '[]');
    let idx = docs.findIndex(d => d.id === currentPatientId);
    if(idx !== -1) {
        if(!docs[idx].unavailableDates) docs[idx].unavailableDates = [];
        if(!docs[idx].unavailableDates.includes(dp)) {
            docs[idx].unavailableDates.push(dp);
            localStorage.setItem('medicare_doctors', JSON.stringify(docs));
            showToast('Día Libre agregado.');
            renderDoctorVacations(docs[idx]);
        } else {
            showToast('Esa fecha ya estaba bloqueada.');
        }
    }
};

window.removeDoctorVacation = (dateStr) => {
    let docs = JSON.parse(localStorage.getItem('medicare_doctors') || '[]');
    let idx = docs.findIndex(d => d.id === currentPatientId);
    if(idx !== -1 && docs[idx].unavailableDates) {
        docs[idx].unavailableDates = docs[idx].unavailableDates.filter(d => d !== dateStr);
        localStorage.setItem('medicare_doctors', JSON.stringify(docs));
        renderDoctorVacations(docs[idx]);
    }
};

window.saveDoctorProfile = () => {
    const bio = document.getElementById('doc-bio').value;
    
    let docs = JSON.parse(localStorage.getItem('medicare_doctors') || '[]');
    let idx = docs.findIndex(d => d.id === currentPatientId);
    if(idx !== -1) {
        docs[idx].bio = bio;
        if(tempDoctorPhoto) docs[idx].photo = tempDoctorPhoto;
        localStorage.setItem('medicare_doctors', JSON.stringify(docs));
        showToast('Perfil Médico guardado exitosamente.');
        document.getElementById('doctor-profile-modal').classList.add('hidden');
        renderRoleData(); // to rehydrate if needed
    }
};

