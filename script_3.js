<script>
            // --- CONTROL DE SESIÓN: redirigir a index (login) si no hay sesión ---
            (function () {
                const sesionStr = sessionStorage.getItem('sesion_usuario');
                if (!sesionStr) {
                    window.location.replace('index.html');
                    return;
                }
                try {
                    const sesion = JSON.parse(sesionStr);
                    // Esperar a que el DOM esté listo para actualizar la UI
                    document.addEventListener('DOMContentLoaded', () => {
                        const nombreEl = document.getElementById('nombreUsuario');
                        const rolEl = document.getElementById('rolUsuario');
                        if (nombreEl) nombreEl.textContent = sesion.nombre || sesion.email;
                        if (rolEl) {
                            rolEl.textContent = sesion.rol || 'Usuario';
                            if (!sesion.rol) rolEl.style.display = 'none';
                        }
                    });
                } catch (e) {
                    console.error("Error en sesión:", e);
                    window.location.replace('index.html');
                }
            })();

            function cerrarSesion() {
                if (confirm('¿Deseas cerrar la sesión?')) {
                    sessionStorage.removeItem('sesion_usuario');
                    window.location.replace('index.html');
                }
            }

            // Secuencia inicial completa
            let secuenciaCompleta = JSON.parse(localStorage.getItem('secuenciaCompleta')) || [
                1, 2, 17, 8, 14, 92, 15, 19, 16, 23, 56, 20, 21, 35, 13, 25, 24, 69, 36, 22, 29, 47, 34, 41, 33, 48, 44, 38, 100, 50, 39, 60, 51, 61, 54, 62, 42, 64, 49, 12, 45, 75, 6, 77, 27, 46, 70, 66, 78, 57, 81, 72, 73, 58, 89, 79, 86, 83, 59, 11, 95, 90, 87, 94, 96, 68, 97, 103, 91, 63, 55, 99, 102, 101, 28, 52, 93, 9, 67, 4, 7
            ];

            // Números eliminados
            let numerosEliminados = JSON.parse(localStorage.getItem('numerosEliminados')) || [];
            let numerosNuevos = JSON.parse(localStorage.getItem('numerosNuevos')) || [];

            // Números resaltados
            let numerosResaltados = JSON.parse(localStorage.getItem('numerosResaltados')) || {};

            const SUPABASE_URL = 'https://cuazklemfqmhbwnlbakj.supabase.co';
            const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN1YXprbGVtZnFtaGJ3bmxiYWtqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk3MjgwOTQsImV4cCI6MjA4NTMwNDA5NH0.PWserDTk1HICRqpzgNNguh14WN4qz-f8Zxu5qDDBUZk';
            const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

            let db_intercambios = {}; // Aquí se guardan los swaps y rreemplazos
            let db_intercambios_consulta = {}; // Para mostrar como consulta después de reiniciar
            let numerosResaltados_consulta = {}; // Para mostrar Santa Rosa después de reiniciar
            let db_unidades_status = JSON.parse(localStorage.getItem('db_unidades_status')) || {}; // NUEVO: Status de unidades (Inhabilitada, No trabaja, etc.)

            // --- SINCRONIZACIÓN GLOBAL AL INICIO ---
            (async function sincronizarConfiguracionGlobal() {
                try {
                    const { data, error } = await supabaseClient
                        .from('pizarra_datos')
                        .select('data')
                        .eq('id', 'global_unidades_status')
                        .maybeSingle();

                    if (data && data.data) {
                        const globalStatus = typeof data.data === 'string' ? JSON.parse(data.data) : data.data;
                        // Mezclamos con lo local, el remoto manda
                        db_unidades_status = { ...db_unidades_status, ...globalStatus };
                        localStorage.setItem('db_unidades_status', JSON.stringify(db_unidades_status));
                    }
                } catch (e) {
                    console.warn("Fallo al sincronizar status global:", e);
                }
            })();

            /**
             * Función quirúrgica para registrar eventos en la tabla de auditoría.
             */
            async function registrarAuditoria(accion, detalles = {}) {
                try {
                    const sesionStr = sessionStorage.getItem('sesion_usuario');
                    if (!sesionStr) return;
                    const sesion = JSON.parse(sesionStr);

                    await supabaseClient.from('auditoria_pizarra').insert([{
                        usuario_email: sesion.email,
                        accion: accion,
                        detalles: detalles
                    }]);
                } catch (e) {
                    console.error("Error silencioso en auditoría:", e);
                }
            }

            const COLORES_INTERCAMBIO = [
                'radial-gradient(circle at center, #6a11cb 0%, #2575fc 100%)', // Púrpura-Azul
                'radial-gradient(circle at center, #ff0844 0%, #ffb199 100%)', // Rojo-Rosa
                'radial-gradient(circle at center, #f093fb 0%, #f5576c 100%)', // Rosa-Fucsia
                'radial-gradient(circle at center, #00b09b 0%, #96c93d 100%)', // Turcosa-Lima
                'radial-gradient(circle at center, #f6d365 0%, #fda085 100%)', // Amarillo-Naranja
                'radial-gradient(circle at center, #5eead4 0%, #0d9488 100%)', // Cerceta
                'radial-gradient(circle at center, #a18cd1 0%, #fbc2eb 100%)', // Lavanda
                'radial-gradient(circle at center, #84fab0 0%, #8fd3f4 100%)', // Menta-Azul
                'radial-gradient(circle at center, #e0c3fc 0%, #8ec5fc 100%)', // Lila-Cielo
                'radial-gradient(circle at center, #fccb90 0%, #d57eeb 100%)', // Melocoton-Morado
                'radial-gradient(circle at center, #30cfd0 0%, #330867 100%)', // Cian-Azul Profundo
                'radial-gradient(circle at center, #516395 0%, #614385 100%)', // Pizarra-Violeta
                'radial-gradient(circle at center, #02aab0 0%, #00cdac 100%)', // Verde Mar
                'radial-gradient(circle at center, #ff5858 0%, #f09819 100%)', // Rojo-Fuego
                'radial-gradient(circle at center, #4facfe 0%, #00f2fe 100%)', // Azul Electrico
                'radial-gradient(circle at center, #43e97b 0%, #38f9d7 100%)', // Verde Lima-Cian
                'radial-gradient(circle at center, #fa709a 0%, #fee140 100%)', // Rosa-Dorado
                'radial-gradient(circle at center, #667eea 0%, #764ba2 100%)', // Indigo-Purpura
                'radial-gradient(circle at center, #3f51b1 0%, #ff3166 100%)', // Azul-Rojo
                'radial-gradient(circle at center, #11998e 0%, #38ef7d 100%)'  // Esmeralda-Verde
            ];

            // Configuración
            const diasSemana = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

            // Cargar numerosPorDia desde localStorage o usar valores por defecto
            let numerosPorDia = JSON.parse(localStorage.getItem('numerosPorDia')) || [22, 44, 45, 44, 45, 44, 45];

            // FUNCIÓN PARA MOSTRAR MODAL DE NÚMEROS DE UNIDADES
            function abrirModalUnidades() {
                const modal = document.createElement('div');
                modal.className = 'modal no-print';
                modal.id = 'modalConfigUnidades';
                modal.style.display = 'flex';

                let inputsHTML = '';
                diasSemana.forEach((dia, index) => {
                    inputsHTML += `
                        <div class="input-group" style="margin-bottom: 15px;">
                            <label style="font-weight: bold; color: #2c3e50;">📅 ${dia}</label>
                            <input type="number" id="unidadesDia${index}" value="${numerosPorDia[index]}" min="1" max="100" style="padding: 8px; border: 1px solid #cbd5e0; border-radius: 6px;">
                        </div>
                    `;
                });

                modal.innerHTML = `
                    <div class="modal-content" style="max-width: 400px; border-radius: 12px; box-shadow: 0 10px 25px rgba(0,0,0,0.1);">
                        <h3 style="margin-bottom: 20px; color: #2c3e50; text-align: center;">⚙️ Cantidad de Unidades</h3>
                        <div style="max-height: 400px; overflow-y: auto; padding-right: 10px;">
                            ${inputsHTML}
                        </div>
                        <div class="modal-buttons" style="margin-top: 20px; display: flex; gap: 10px;">
                            <button onclick="guardarConfiguracionUnidades()" class="btn-success" style="flex: 2;">💾 Guardar Cambios</button>
                            <button onclick="cerrarModalUnidades()" class="btn-secondary" style="flex: 1;">Cancelar</button>
                        </div>
                    </div>
                `;

                document.body.appendChild(modal);

                window.cerrarModalUnidades = function () {
                    document.body.removeChild(modal);
                };
            }

            function guardarConfiguracionUnidades() {
                const nuevasUnidades = [];
                for (let i = 0; i < 7; i++) {
                    const val = parseInt(document.getElementById(`unidadesDia${i}`).value);
                    if (isNaN(val) || val < 1) {
                        mostrarMensaje('❌ Por favor ingresa números válidos');
                        return;
                    }
                    nuevasUnidades.push(val);
                }

                numerosPorDia = nuevasUnidades;
                localStorage.setItem('numerosPorDia', JSON.stringify(numerosPorDia));

                mostrarMensaje('✅ Configuración de unidades actualizada');
                cerrarModalUnidades();

                // Regenerar todo para aplicar cambios
                if (typeof generarDias === 'function') generarDias();
                if (typeof actualizarDistribucionDinamica === 'function') actualizarDistribucionDinamica();
                if (typeof generarSecuenciaVisual === 'function') generarSecuenciaVisual();

                // Guardar en Supabase para que llegue a otros dispositivos (consultap.html)
                if (typeof guardarSecuenciaEnSupabase === 'function') {
                    guardarSecuenciaEnSupabase();
                }
            }

            let fechaInicio = null;
            let fechaFin = null;
            let totalDiasMostrar = parseInt(localStorage.getItem('totalDiasMostrar')) || 7;
            let indiceInicioGlobal = parseInt(localStorage.getItem('indiceInicioGlobal')) || 0;
            let numeroBuscadoActual = null;
            let tipoInsercion = 'una-vez';
            let tipoEliminacion = 'una-vez';

            // Variable para controlar si estamos en modo lectura
            let esModoLectura = false;

            // Clave de acceso
            const CLAVE_ACCESO = "huggins8000";


            // Inicializar
            document.addEventListener('DOMContentLoaded', function () {
                // Cargar datos locales primero para respuesta inmediata
                const localSwaps = localStorage.getItem('db_intercambios');
                if (localSwaps) {
                    try { db_intercambios = JSON.parse(localSwaps); } catch (e) { }
                }

                // Cargar datos de consulta también
                const localSwapsConsulta = localStorage.getItem('db_intercambios_consulta');
                if (localSwapsConsulta) {
                    try { db_intercambios_consulta = JSON.parse(localSwapsConsulta); } catch (e) { }
                }
                const localResaltadosConsulta = localStorage.getItem('numerosResaltados_consulta');
                if (localResaltadosConsulta) {
                    try { numerosResaltados_consulta = JSON.parse(localResaltadosConsulta); } catch (e) { }
                }

                // Verificar primero si es una copia
                if (verificarSiEsCopia()) {
                    esModoLectura = true;
                    configurarModoLectura();
                } else {
                    inicializarFechas();
                }
                configurarEventosTeclado();

                // Establecer fechas de lunes a viernes para los 20 calendarios de resaltado
                actualizarFechasResaltado();

                // Generar la visualización de secuencia inicial
                generarSecuenciaVisual();

                // CAMBIO AGREGADO: Aplicar estilo inicial a campos con números
                aplicarEstiloCamposInicial();

                // Cargar intercambios de la nube al iniciar
                cargarEstadoTotal();

                // Carga inicial de la distribución
                setTimeout(actualizarDistribucionDinamica, 1000);

                // NUEVO: Intentar cargar automáticamente las últimas asignaciones de Santa Rosa si no hay nada en consulta
                if (!numerosResaltados_consulta || Object.keys(numerosResaltados_consulta).length === 0) {
                    setTimeout(() => {
                        console.log("🔍 Intentando carga automática de Santa Rosa anterior para referencia...");
                        consultarSantaRosaAnterior();
                    }, 2000);
                }
            });

            // CAMBIO AGREGADO: Función para aplicar estilo inicial a campos con números
            function aplicarEstiloCamposInicial() {
                // Seleccionar todos los campos de número en las tablas de resaltado
                const inputsNumeros = document.querySelectorAll('.tabla-resaltado input[type="number"]');

                inputsNumeros.forEach(input => {
                    // Verificar si el campo tiene un valor numérico
                    if (input.value && !isNaN(parseInt(input.value)) && parseInt(input.value) > 0) {
                        input.style.backgroundColor = '#e9ecef';
                        input.style.borderColor = '#adb5bd';
                        input.style.color = '#495057';
                    }
                });
            }

            // NUEVA FUNCIÓN: Generar visualización de la secuencia
            function generarSecuenciaVisual() {
                const container = document.getElementById('secuenciaNumeros');
                const totalElement = document.getElementById('totalSecuencia');
                const inicioElement = document.getElementById('inicioSecuencia');
                const eliminadosElement = document.getElementById('numerosEliminadosSecuencia');
                const nuevosElement = document.getElementById('numerosNuevosSecuencia');

                // Limpiar contenedor
                container.innerHTML = '';

                // Calcular índice de fin (donde termina la secuencia para el rango de fechas)
                let indiceFin = indiceInicioGlobal;
                let fechaActual = new Date(fechaInicio);
                const diffTime = Math.abs(fechaFin - fechaInicio);
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

                for (let i = 0; i < diffDays; i++) {
                    const diaSemana = fechaActual.getDay();
                    const cantidadNumeros = numerosPorDia[diaSemana];
                    indiceFin = (indiceFin + cantidadNumeros) % secuenciaCompleta.length;
                    fechaActual.setDate(fechaActual.getDate() + 1);
                }

                // Ajustar índice de fin para que sea el último número del último día
                indiceFin = (indiceFin - 1 + secuenciaCompleta.length) % secuenciaCompleta.length;

                // Generar números de la secuencia
                secuenciaCompleta.forEach((numero, index) => {
                    const numeroElement = document.createElement('div');
                    numeroElement.className = 'secuencia-numero';
                    numeroElement.textContent = numero;

                    // MODIFICACIÓN: Marcar número de inicio en naranja
                    if (index === indiceInicioGlobal) {
                        numeroElement.classList.add('inicio');
                    }

                    // MODIFICACIÓN: Marcar número de fin en verde limón
                    if (index === indiceFin) {
                        numeroElement.classList.add('fin');
                    }

                    // Marcar números eliminados
                    if (numerosEliminados.includes(numero)) {
                        numeroElement.classList.add('eliminado');
                    }

                    // Marcar números nuevos
                    if (numerosNuevos.includes(numero)) {
                        numeroElement.classList.add('nuevo');
                    }

                    container.appendChild(numeroElement);
                });

                // Actualizar estadísticas
                totalElement.textContent = secuenciaCompleta.length;
                inicioElement.textContent = indiceInicioGlobal + 1;
                eliminadosElement.textContent = numerosEliminados.length;
                nuevosElement.textContent = numerosNuevos.length;
            }

            // FUNCIÓN PARA SOLICITAR CLAVE AL APLICAR
            function solicitarClaveParaAplicar() {
                document.getElementById('modalClave').style.display = 'flex';
            }

            // NUEVA FUNCIÓN: SOLICITAR CLAVE PARA CREAR COPIA
            function solicitarClaveParaCrearCopia() {
                document.getElementById('modalClaveCopia').style.display = 'flex';
            }

            function cerrarModalClave() {
                document.getElementById('modalClave').style.display = 'none';
                document.getElementById('claveAcceso').value = '';
            }

            // NUEVA FUNCIÓN: CERRAR MODAL DE CLAVE PARA COPIA
            function cerrarModalClaveCopia() {
                document.getElementById('modalClaveCopia').style.display = 'none';
                document.getElementById('claveAccesoCopia').value = '';
            }

            function verificarClaveYConfigurar() {
                const claveIngresada = document.getElementById('claveAcceso').value;

                if (claveIngresada === CLAVE_ACCESO) {
                    cerrarModalClave();
                    configurarFechas();
                } else {
                    mostrarMensaje('❌ Clave incorrecta');
                    document.getElementById('claveAcceso').value = '';
                    document.getElementById('claveAcceso').focus();
                }
            }

            // NUEVA FUNCIÓN: VERIFICAR CLAVE Y CREAR COPIA
            function verificarClaveYCrearCopia() {
                const claveIngresada = document.getElementById('claveAccesoCopia').value;

                if (claveIngresada === CLAVE_ACCESO) {
                    cerrarModalClaveCopia();
                    crearCopiaPagina();
                } else {
                    mostrarMensaje('❌ Clave incorrecta');
                    document.getElementById('claveAccesoCopia').value = '';
                    document.getElementById('claveAccesoCopia').focus();
                }
            }

            // NUEVA FUNCIÓN: QUITAR RESALTADO ROJO
            function quitarResaltadoRojo() {
                const todosNumeros = document.querySelectorAll('.numero');
                let numerosDesmarcados = 0;

                todosNumeros.forEach(numeroElement => {
                    if (numeroElement.classList.contains('numero-encontrado')) {
                        numeroElement.classList.remove('numero-encontrado');
                        numerosDesmarcados++;
                    }
                });

                if (numerosDesmarcados > 0) {
                    mostrarMensaje(`✅ Se quitaron ${numerosDesmarcados} resaltados rojos`);
                } else {
                    mostrarMensaje('ℹ️ No hay números resaltados en rojo para quitar');
                }
            }

            // FUNCIÓN PARA VERIFICAR SI ES UNA COPIA - ACTUALIZADA
            // ============================================
            // FUNCIÓN CORREGIDA: VERIFICAR SI ES COPIA - ACTUALIZA FECHAS CORRECTAMENTE
            // ============================================
            // ============================================
            // VERIFICAR SI ES COPIA - VERSIÓN CORREGIDA Y FORZADA
            // ============================================
            function verificarSiEsCopia() {
                const urlParams = new URLSearchParams(window.location.search);
                const datosCopia = urlParams.get('copia') || urlParams.get('vista');

                if (datosCopia) {
                    try {
                        const datos = JSON.parse(atob(datosCopia));

                        if (datos.esCopia) {
                            console.log("✅ Cargando datos de copia:", datos);

                            // ============================================
                            // 1. CARGAR TODOS LOS DATOS DEL REGISTRO
                            // ============================================
                            secuenciaCompleta = datos.secuenciaCompleta || [];
                            numerosEliminados = datos.numerosEliminados || [];
                            numerosNuevos = datos.numerosNuevos || [];
                            numerosResaltados = datos.numerosResaltados || {};
                            db_intercambios = datos.intercambios || {};
                            indiceInicioGlobal = datos.indiceInicioGlobal || 0;

                            // ============================================
                            // 2. FORZAR LAS FECHAS DESDE LOS DATOS DE LA URL
                            // ============================================
                            let fechaInicioStr = datos.fechaInicio;
                            let fechaFinStr = datos.fechaFin;

                            console.log("📅 Fechas desde URL:", fechaInicioStr, fechaFinStr);

                            // Si vienen como string ISO, limpiar
                            if (fechaInicioStr && fechaInicioStr.includes('T')) {
                                fechaInicioStr = fechaInicioStr.split('T')[0];
                            }
                            if (fechaFinStr && fechaFinStr.includes('T')) {
                                fechaFinStr = fechaFinStr.split('T')[0];
                            }

                            // ============================================
                            // 3. ACTUALIZAR VARIABLES GLOBALES DE FECHA
                            // ============================================
                            if (fechaInicioStr) {
                                const [y, m, d] = fechaInicioStr.split('-').map(Number);
                                fechaInicio = new Date(y, m - 1, d);
                                console.log("✅ fechaInicio FORZADA:", fechaInicio, fechaInicioStr);
                            }

                            if (fechaFinStr) {
                                const [y, m, d] = fechaFinStr.split('-').map(Number);
                                fechaFin = new Date(y, m - 1, d);
                                console.log("✅ fechaFin FORZADA:", fechaFin, fechaFinStr);
                            }

                            // ============================================
                            // 4. CALCULAR TOTAL DE DÍAS CORRECTAMENTE
                            // ============================================
                            if (fechaInicio && fechaFin) {
                                const diffTime = Math.abs(fechaFin - fechaInicio);
                                totalDiasMostrar = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
                                console.log("✅ totalDiasMostrar FORZADO:", totalDiasMostrar);
                            } else {
                                // Fallback: usar el valor del registro
                                totalDiasMostrar = datos.totalDiasMostrar || 7;
                            }

                            // ============================================
                            // 5. ACTUALIZAR INPUTS DE FECHA EN LA INTERFAZ
                            // ============================================
                            setTimeout(() => {
                                const fechaInicioInput = document.getElementById('fechaInicio');
                                const fechaFinInput = document.getElementById('fechaFin');

                                if (fechaInicioInput && fechaInicio) {
                                    fechaInicioInput.value = formatDateForInput(fechaInicio);
                                }
                                if (fechaFinInput && fechaFin) {
                                    fechaFinInput.value = formatDateForInput(fechaFin);
                                }

                                // Actualizar selector de días
                                const diasSelect = document.getElementById('diasMostrar');
                                if (diasSelect && totalDiasMostrar) {
                                    if (totalDiasMostrar === 7) diasSelect.value = '7';
                                    else if (totalDiasMostrar === 14) diasSelect.value = '14';
                                    else if (totalDiasMostrar === 21) diasSelect.value = '21';
                                    else if (totalDiasMostrar === 28) diasSelect.value = '28';
                                    else diasSelect.value = 'custom';
                                }

                                // ============================================
                                // 6. FORZAR REGENERACIÓN COMPLETA DE LA PIZARRA
                                // ============================================
                                if (typeof generarDias === 'function') {
                                    generarDias();
                                }
                                if (typeof generarSecuenciaVisual === 'function') {
                                    generarSecuenciaVisual();
                                }

                                console.log("🎯 Pizarra regenerada con fechas:",
                                    formatDateForInput(fechaInicio),
                                    formatDateForInput(fechaFin)
                                );

                            }, 100);

                            return true;
                        }
                    } catch (e) {
                        console.error('Error al cargar copia:', e);
                    }
                }
                return false;
            }
            // FUNCIÓN PARA CONFIGURAR MODO LECTURA
            function configurarModoLectura() {
                // Ocultar controles de administración
                document.getElementById('controlesAdmin').style.display = 'none';
                document.getElementById('estadisticas').style.display = 'none';

                // Mostrar controles de lectura
                document.getElementById('controlesLectura').style.display = 'block';

                // Cambiar título
                document.getElementById('tituloPrincipal').textContent = '📅 Pizarra - Vista de Solo Lectura';

                // Generar días en modo solo lectura
                generarDias();
            }

            // FUNCIÓN PARA CREAR COPIA DE LA PÁGINA - CON URL AMIGABLE
            function _getDatosCopia() {
                return {
                    secuenciaCompleta: JSON.parse(localStorage.getItem('secuenciaCompleta')) || [],
                    numerosEliminados: JSON.parse(localStorage.getItem('numerosEliminados')) || [],
                    numerosNuevos: JSON.parse(localStorage.getItem('numerosNuevos')) || [],
                    numerosResaltados: JSON.parse(localStorage.getItem('numerosResaltados')) || {},
                    fechaInicio: localStorage.getItem('fechaInicio'),
                    fechaFin: localStorage.getItem('fechaFin'),
                    totalDiasMostrar: parseInt(localStorage.getItem('totalDiasMostrar')) || 7,
                    indiceInicioGlobal: parseInt(localStorage.getItem('indiceInicioGlobal')) || 0,
                    intercambios: JSON.parse(localStorage.getItem('intercambios')) || {},
                    unidades_status: JSON.parse(localStorage.getItem('db_unidades_status')) || {},
                    esCopia: true
                };
            }

            function crearCopiaPagina() {
                const datosCompartir = _getDatosCopia();

                // Codificar datos en base64 para la URL
                const datosCodificados = btoa(JSON.stringify(datosCompartir));

                // Generar URL amigable
                const urlBase = window.location.origin + window.location.pathname;
                const urlCompartir = `${urlBase}?vista=${datosCodificados}`;

                // Crear modal para mostrar la URL
                const modal = document.createElement('div');
                modal.className = 'modal no-print';
                modal.style.display = 'flex';
                modal.innerHTML = `
                <div class="modal-content">
                    <h3>📄 Copia Creada</h3>
                    <p>Comparte esta URL con otros usuarios:</p>
                    <div style="background: #f8f9fa; padding: 10px; border-radius: 8px; margin: 15px 0;">
                        <textarea id="urlCompartir" readonly style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; height: 60px; resize: none; font-family: monospace;">${urlCompartir}</textarea>
                    </div>
                    <div style="margin: 10px 0; font-size: 14px; color: #666;">
                        <strong>📋 Instrucciones:</strong> 
                        <ul style="text-align: left; margin: 10px 0; padding-left: 20px;">
                            <li>Copia esta URL y compártela</li>
                            <li>La URL contiene todos tus datos actuales</li>
                            <li>Al abrirla, se verá en modo solo lectura</li>
                        </ul>
                    </div>
                    <div class="modal-buttons">
                        <button onclick="copiarUrlCompartir()" class="btn-primary">📋 Copiar URL</button>
                        <button onclick="cerrarModalCopia()" class="btn-secondary">Cerrar</button>
                        <button onclick="probarCopia()" class="btn-success">🔗 Probar Enlace</button>
                    </div>
                </div>
            `;

                document.body.appendChild(modal);

                // Función para copiar URL
                window.copiarUrlCompartir = function () {
                    const urlInput = document.getElementById('urlCompartir');
                    urlInput.select();
                    document.execCommand('copy');
                    mostrarMensaje('✅ URL copiada al portapapeles');
                };

                // Función para cerrar modal
                window.cerrarModalCopia = function () {
                    document.body.removeChild(modal);
                };

                // Función para probar la copia
                window.probarCopia = function () {
                    window.open(urlCompartir, '_blank');
                    mostrarMensaje('✅ Copia abierta en nueva pestaña');
                };

                // Cerrar modal al hacer clic fuera
                modal.addEventListener('click', function (e) {
                    if (e.target === this) {
                        document.body.removeChild(modal);
                    }
                });

                mostrarMensaje('✅ Copia creada correctamente');
            }

            function inicializarFechas() {
                const fechaInicioGuardada = localStorage.getItem('fechaInicio');
                const fechaFinGuardada = localStorage.getItem('fechaFin');

                if (fechaInicioGuardada && fechaFinGuardada) {
                    fechaInicio = new Date(fechaInicioGuardada);
                    fechaFin = new Date(fechaFinGuardada);
                } else {
                    const hoy = new Date();
                    fechaInicio = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
                    fechaFin = new Date(fechaInicio);
                    fechaFin.setDate(fechaFin.getDate() + totalDiasMostrar - 1);

                    localStorage.setItem('fechaInicio', fechaInicio.toISOString());
                    localStorage.setItem('fechaFin', fechaFin.toISOString());
                }

                document.getElementById('fechaInicio').value = formatDateForInput(fechaInicio);
                document.getElementById('fechaFin').value = formatDateForInput(fechaFin);
                document.getElementById('diasMostrar').value = totalDiasMostrar;

                generarDias();
                actualizarListaEliminados();
                generarSecuenciaVisual(); // Actualizar visualización de secuencia
            }

            function formatDateForInput(date) {
                const year = date.getFullYear();
                const month = String(date.getMonth() + 1).padStart(2, '0');
                const day = String(date.getDate()).padStart(2, '0');
                return `${year}-${month}-${day}`;
            }

            function configurarFechas() {
                const fechaInicioInput = document.getElementById('fechaInicio').value;
                const fechaFinInput = document.getElementById('fechaFin').value;
                const diasMostrar = document.getElementById('diasMostrar').value;

                if (fechaInicioInput) {
                    const [year, month, day] = fechaInicioInput.split('-');
                    fechaInicio = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
                }

                if (diasMostrar === 'custom') {
                    if (fechaFinInput) {
                        const [year, month, day] = fechaFinInput.split('-');
                        fechaFin = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
                    }
                } else {
                    totalDiasMostrar = parseInt(diasMostrar);
                    fechaFin = new Date(fechaInicio);
                    fechaFin.setDate(fechaFin.getDate() + totalDiasMostrar - 1);
                    document.getElementById('fechaFin').value = formatDateForInput(fechaFin);
                }

                localStorage.setItem('fechaInicio', fechaInicio.toISOString());
                localStorage.setItem('fechaFin', fechaFin.toISOString());
                localStorage.setItem('totalDiasMostrar', totalDiasMostrar);

                generarDias();
                actualizarFechasResaltado();
                mostrarMensaje('✅ Fechas actualizadas');
            }

            function usarFechaActual() {
                const hoy = new Date();
                fechaInicio = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
                fechaFin = new Date(fechaInicio);
                fechaFin.setDate(fechaFin.getDate() + totalDiasMostrar - 1);

                document.getElementById('fechaInicio').value = formatDateForInput(fechaInicio);
                document.getElementById('fechaFin').value = formatDateForInput(fechaFin);

                localStorage.setItem('fechaInicio', fechaInicio.toISOString());
                localStorage.setItem('fechaFin', fechaFin.toISOString());

                generarDias();
                actualizarFechasResaltado();
                mostrarMensaje('✅ Fecha actual establecida');
            }

            function iniciarDesdeNumero() {
                const input = document.getElementById('numeroInicio');
                const numeroInicio = parseInt(input.value);

                if (!isNaN(numeroInicio) && numeroInicio > 0) {
                    const indice = secuenciaCompleta.indexOf(numeroInicio);

                    if (indice !== -1) {
                        indiceInicioGlobal = indice;
                        localStorage.setItem('indiceInicioGlobal', indiceInicioGlobal);
                        input.value = '';
                        generarDias();
                        generarSecuenciaVisual(); // Actualizar visualización de secuencia
                        actualizarDistribucionDinamica(); // Actualizar distribución en cambio global
                        mostrarMensaje(`✅ Secuencia iniciada desde el número ${numeroInicio}`);
                    } else {
                        mostrarMensaje('❌ El número no existe en la secuencia');
                    }
                } else {
                    mostrarMensaje('❌ Ingresa un número válido');
                }
            }

            function agregarNumero() {
                const input = document.getElementById('nuevoNumero');
                const nuevoNumero = parseInt(input.value);

                if (!isNaN(nuevoNumero) && nuevoNumero > 0) {
                    if (!secuenciaCompleta.includes(nuevoNumero)) {
                        secuenciaCompleta.push(nuevoNumero);
                        if (!numerosNuevos.includes(nuevoNumero)) {
                            numerosNuevos.push(nuevoNumero);
                        }
                        guardarDatos();
                        input.value = '';
                        generarDias();
                        generarSecuenciaVisual(); // Actualizar visualización de secuencia
                        actualizarDistribucionDinamica(); // Actualizar distribución al agregar
                        mostrarMensaje(`✅ ${nuevoNumero} agregado`);
                    } else {
                        mostrarMensaje('⚠️ Este número ya existe');
                    }
                } else {
                    mostrarMensaje('❌ Ingresa un número válido');
                }
            }

            function eliminarNumero() {
                const input = document.getElementById('numeroEliminar');
                const numeroEliminar = parseInt(input.value);

                if (!isNaN(numeroEliminar) && numeroEliminar > 0) {
                    if (secuenciaCompleta.includes(numeroEliminar)) {
                        if (!numerosEliminados.includes(numeroEliminar)) {
                            numerosEliminados.push(numeroEliminar);
                            guardarDatos();
                            input.value = '';
                            generarDias();
                            generarSecuenciaVisual(); // Actualizar visualización de secuencia
                            actualizarDistribucionDinamica(); // Actualizar resumen de distribución
                            mostrarMensaje(`✅ ${numeroEliminar} eliminado`);
                        } else {
                            // Si ya estaba tachado, igual actualizamos el resumen porque es una acción formal
                            actualizarDistribucionDinamica();
                            mostrarMensaje('⚠️ Este número ya estaba en la lista, el resumen se ha actualizado');
                        }
                    } else {
                        mostrarMensaje('❌ No existe en la secuencia');
                    }
                } else {
                    mostrarMensaje('❌ Ingresa un número válido');
                }
            }

            // MODIFICACIÓN: Nueva función para resaltar números con 5 grupos
            function resaltarNumeros() {
                let mensaje = '';
                let resaltadosExitosos = 0;
                let errores = 0;

                // Procesar cada grupo
                for (let i = 1; i <= 20; i++) {
                    const numeroAmarillo = parseInt(document.getElementById('numeroAmarillo' + i).value);
                    const numeroAzul = parseInt(document.getElementById('numeroAzul' + i).value);
                    const fechaResaltar = document.getElementById('fechaResaltar' + i).value;

                    // Validar que al menos un número esté ingresado en el grupo
                    if (isNaN(numeroAmarillo) && isNaN(numeroAzul)) {
                        continue; // Saltar grupo si no hay números
                    }

                    // Validar que la fecha esté ingresada
                    if (!fechaResaltar) {
                        mensaje += `❌ Grupo ${i}: Fecha no seleccionada `;
                        errores++;
                        continue;
                    }

                    const fecha = new Date(fechaResaltar + 'T00:00:00');
                    if (isNaN(fecha.getTime())) {
                        mensaje += `❌ Grupo ${i}: Fecha inválida `;
                        errores++;
                        continue;
                    }

                    const fechaKey = `${fecha.getFullYear()}-${(fecha.getMonth() + 1).toString().padStart(2, '0')}-${fecha.getDate().toString().padStart(2, '0')}`;

                    // Resaltar número amarillo si está ingresado
                    if (!isNaN(numeroAmarillo) && numeroAmarillo > 0) {
                        const resultado = buscarNumeroEnFechaEspecifica(numeroAmarillo, fecha);
                        if (resultado.encontrado) {
                            if (!numerosResaltados[fechaKey]) {
                                numerosResaltados[fechaKey] = {};
                            }
                            numerosResaltados[fechaKey][numeroAmarillo] = 'amarillo';
                            mensaje += `✅ Grupo ${i}: ${numeroAmarillo} (Turno Tarde) `;
                            resaltadosExitosos++;
                        } else {
                            mensaje += `❌ Grupo ${i}: ${numeroAmarillo} no encontrado `;
                            errores++;
                        }
                    }

                    // Resaltar número azul si está ingresado
                    if (!isNaN(numeroAzul) && numeroAzul > 0) {
                        const resultado = buscarNumeroEnFechaEspecifica(numeroAzul, fecha);
                        if (resultado.encontrado) {
                            if (!numerosResaltados[fechaKey]) {
                                numerosResaltados[fechaKey] = {};
                            }
                            numerosResaltados[fechaKey][numeroAzul] = 'azul';
                            mensaje += `✅ Grupo ${i}: ${numeroAzul} (Turno Mañana) `;
                            resaltadosExitosos++;
                        } else {
                            mensaje += `❌ Grupo ${i}: ${numeroAzul} no encontrado `;
                            errores++;
                        }
                    }
                }

                if (resaltadosExitosos === 0 && errores === 0) {
                    mensaje = 'ℹ️ No se ingresaron números para resaltar';
                }

                guardarDatos();

                // MEJORA: Actualizar primero la UI local para respuesta instantánea
                generarDias();

                // Si el modal está abierto, refrescar sus tablas usando los datos locales actuales
                if (typeof actualizarContenidoSantaRosa === 'function') {
                    actualizarContenidoSantaRosa(false); // false = usar datos locales inmediatos
                }

                // Guardar en segundo plano para sincronizar con otros equipos
                guardarEstadoTotal().then(() => {
                    console.log("Sincronización con Supabase completada");
                });

                mostrarMensaje(mensaje);

                // Limpiar campos después de resaltar
                for (let i = 1; i <= 20; i++) {
                    document.getElementById('numeroAmarillo' + i).value = '';
                    document.getElementById('numeroAzul' + i).value = '';
                }

                // CAMBIO AGREGADO: Aplicar estilo después de limpiar campos
                setTimeout(aplicarEstiloCamposInicial, 100);
            }

            function buscarNumeroEnFechaEspecifica(numero, fecha) {
                const diffTime = fecha - fechaInicio;
                const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

                if (diffDays < 0) {
                    return { encontrado: false, mensaje: 'Fecha anterior al inicio' };
                }

                let indiceParaFecha = indiceInicioGlobal;
                let fechaActual = new Date(fechaInicio);

                for (let i = 0; i < diffDays; i++) {
                    const diaSemana = fechaActual.getDay();
                    const cantidadNumeros = numerosPorDia[diaSemana];
                    indiceParaFecha = (indiceParaFecha + cantidadNumeros) % secuenciaCompleta.length;
                    fechaActual.setDate(fechaActual.getDate() + 1);
                }

                const diaSemana = fecha.getDay();
                let numerosDia = obtenerNumerosDia(indiceParaFecha, diaSemana);
                
                const y0 = fecha.getFullYear();
                const m0 = (fecha.getMonth() + 1).toString().padStart(2, '0');
                const d0 = fecha.getDate().toString().padStart(2, '0');
                const fechaKey = `${y0}-${m0}-${d0}`;

                // Considerar intercambios para la validación
                const numerosConSwaps = numerosDia.map(n => {
                    if (db_intercambios[fechaKey]) {
                        if (db_intercambios[fechaKey][n]) return db_intercambios[fechaKey][n].reemplazo;
                        if (db_intercambios[fechaKey].original === n) return db_intercambios[fechaKey].reemplazo;
                    }
                    return n;
                });

                const encontrado = numerosConSwaps.includes(numero);

                return {
                    encontrado: encontrado,
                    fecha: fecha,
                    numerosDia: numerosConSwaps,
                    indice: indiceParaFecha
                };
            }

            function quitarResaltado() {
                let mensaje = '';
                let quitados = 0;

                // Procesar cada grupo
                for (let i = 1; i <= 20; i++) {
                    const numeroAmarillo = parseInt(document.getElementById('numeroAmarillo' + i).value);
                    const numeroAzul = parseInt(document.getElementById('numeroAzul' + i).value);
                    const fechaResaltar = document.getElementById('fechaResaltar' + i).value;

                    // Validar que al menos un número esté ingresado en el grupo
                    if (isNaN(numeroAmarillo) && isNaN(numeroAzul)) {
                        continue; // Saltar grupo si no hay números
                    }

                    // Validar que la fecha esté ingresada
                    if (!fechaResaltar) {
                        mensaje += `❌ Grupo ${i}: Fecha no seleccionada `;
                        continue;
                    }

                    const fecha = new Date(fechaResaltar + 'T00:00:00');
                    if (isNaN(fecha.getTime())) {
                        mensaje += `❌ Grupo ${i}: Fecha inválida `;
                        continue;
                    }

                    const fechaKey = `${fecha.getFullYear()}-${(fecha.getMonth() + 1).toString().padStart(2, '0')}-${fecha.getDate().toString().padStart(2, '0')}`;

                    // Posibles keys afectadas por el bug anterior (timezone shift)
                    let posiblesKeys = [fechaKey];
                    try {
                        posiblesKeys.push(fecha.toISOString().split('T')[0]);
                        let d2 = new Date(fecha.getTime()); d2.setDate(d2.getDate() - 1);
                        let d3 = new Date(fecha.getTime()); d3.setDate(d3.getDate() + 1);
                        posiblesKeys.push(`${d2.getFullYear()}-${(d2.getMonth() + 1).toString().padStart(2, '0')}-${d2.getDate().toString().padStart(2, '0')}`);
                        posiblesKeys.push(`${d3.getFullYear()}-${(d3.getMonth() + 1).toString().padStart(2, '0')}-${d3.getDate().toString().padStart(2, '0')}`);
                    } catch(e) {}
                    
                    posiblesKeys = [...new Set(posiblesKeys)]; // Evitar duplicados

                    // Quitar resaltado del número amarillo si está ingresado
                    if (!isNaN(numeroAmarillo) && numeroAmarillo > 0) {
                        let quitadoLocal = false;
                        for (let key of posiblesKeys) {
                            if (numerosResaltados[key] && numerosResaltados[key][numeroAmarillo]) {
                                delete numerosResaltados[key][numeroAmarillo];
                                quitadoLocal = true;
                                if (Object.keys(numerosResaltados[key]).length === 0) delete numerosResaltados[key];
                            }
                        }
                        if (quitadoLocal) {
                            quitados++;
                            mensaje += `✅ Grupo ${i}: Resaltado quitado de ${numeroAmarillo} `;
                        } else {
                            mensaje += `⚠️ Grupo ${i}: ${numeroAmarillo} no está resaltado `;
                        }
                    }

                    // Quitar resaltado del número azul si está ingresado
                    if (!isNaN(numeroAzul) && numeroAzul > 0) {
                        let quitadoLocal = false;
                        for (let key of posiblesKeys) {
                            if (numerosResaltados[key] && numerosResaltados[key][numeroAzul]) {
                                delete numerosResaltados[key][numeroAzul];
                                quitadoLocal = true;
                                if (Object.keys(numerosResaltados[key]).length === 0) delete numerosResaltados[key];
                            }
                        }
                        if (quitadoLocal) {
                            quitados++;
                            mensaje += `✅ Grupo ${i}: Resaltado quitado de ${numeroAzul} `;
                        } else {
                            mensaje += `⚠️ Grupo ${i}: ${numeroAzul} no está resaltado `;
                        }
                    }
                }

                if (quitados === 0 && mensaje === '') {
                    mensaje = 'ℹ️ No se encontraron resaltados para quitar';
                }

                guardarDatos();

                // MEJORA: Respuesta visual instantánea
                generarDias();

                if (typeof actualizarContenidoSantaRosa === 'function') {
                    actualizarContenidoSantaRosa(false);
                }

                guardarEstadoTotal().then(() => {
                    console.log("Sincronización de remoción completada");
                });

                mostrarMensaje(mensaje);

                // Limpiar campos después de quitar resaltado
                for (let i = 1; i <= 20; i++) {
                    document.getElementById('numeroAmarillo' + i).value = '';
                    document.getElementById('numeroAzul' + i).value = '';
                }

                // CAMBIO AGREGADO: Aplicar estilo después de limpiar campos
                setTimeout(aplicarEstiloCamposInicial, 100);
            }

            // FUNCIONES DE BÚSQUEDA PARA MODO ADMIN
            function buscarNumero() {
                const input = document.getElementById('numeroBuscar');
                const numeroBuscar = parseInt(input.value);

                if (!isNaN(numeroBuscar) && numeroBuscar > 0) {
                    numeroBuscadoActual = numeroBuscar;
                    const resultados = buscarNumeroEnSecuencia(numeroBuscar);
                    mostrarResultadosBusqueda(numeroBuscar, resultados);
                    input.value = '';
                } else {
                    mostrarMensaje('❌ Ingresa un número válido');
                }
            }

            // FUNCIÓN DE BÚSQUEDA PARA MODO LECTURA
            function buscarNumeroLectura() {
                const input = document.getElementById('numeroBuscarLectura');
                const numeroBuscar = parseInt(input.value);

                if (!isNaN(numeroBuscar) && numeroBuscar > 0) {
                    numeroBuscadoActual = numeroBuscar;
                    const resultados = buscarNumeroEnSecuencia(numeroBuscar);
                    mostrarResultadosBusqueda(numeroBuscar, resultados);
                    input.value = '';
                } else {
                    mostrarMensaje('❌ Ingresa un número válido');
                }
            }

            function buscarNumeroEnSecuencia(numero) {
                const resultados = [];
                let fechaCursor = new Date(fechaInicio);
                fechaCursor.setHours(12, 0, 0, 0); // Normalizar

                let indiceSecuencia = indiceInicioGlobal;

                const diffTime = Math.abs(fechaFin - fechaInicio);
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

                for (let i = 0; i < diffDays; i++) {
                    const diaSemana = fechaCursor.getDay();
                    const numerosDia = obtenerNumerosDia(indiceSecuencia, diaSemana);
                    const y = fechaCursor.getFullYear();
                    const m = String(fechaCursor.getMonth() + 1).padStart(2, '0');
                    const d = String(fechaCursor.getDate()).padStart(2, '0');
                    const fechaKey = `${y}-${m}-${d}`;

                    let posEncontrada = -1;

                    // Verificar cada número del día considerando intercambios
                    for (let j = 0; j < numerosDia.length; j++) {
                        let nOriginal = numerosDia[j];
                        let nEfectivo = nOriginal;

                        // Aplicar lógica de intercambio si existe
                        if (db_intercambios[fechaKey]) {
                            if (db_intercambios[fechaKey][nOriginal]) {
                                nEfectivo = db_intercambios[fechaKey][nOriginal].reemplazo;
                            } else if (db_intercambios[fechaKey].original === nOriginal) {
                                nEfectivo = db_intercambios[fechaKey].reemplazo;
                            }
                        }

                        if (nEfectivo === numero) {
                            posEncontrada = indiceSecuencia + j + 1;
                            break;
                        }
                    }

                    if (posEncontrada !== -1) {
                        resultados.push({
                            dia: diasSemana[diaSemana],
                            fecha: new Date(fechaCursor),
                            posicion: posEncontrada
                        });
                    }

                    indiceSecuencia = (indiceSecuencia + numerosDia.length) % secuenciaCompleta.length;
                    fechaCursor.setDate(fechaCursor.getDate() + 1);
                }

                return resultados;
            }

            function mostrarResultadosBusqueda(numero, resultados) {
                const modal = document.getElementById('modalBuscar');
                const contenido = document.getElementById('resultadoBusqueda');

                if (resultados.length > 0) {
                    let html = `<h4>El número <strong>${numero}</strong> aparece en ${resultados.length} día(s):</h4>`;

                    resultados.forEach(resultado => {
                        const fechaFormateada = resultado.fecha.toLocaleDateString('es-ES', {
                            weekday: 'long',
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric'
                        });
                        html += `
                        <div class="resultado-item">
                            <div>
                                <div class="resultado-dia">${resultado.dia}</div>
                                <div class="resultado-fecha">${fechaFormateada}</div>
                            </div>
                            <div class="resultado-posicion">Posición ${resultado.posicion}</div>
                        </div>
                    `;
                    });

                    contenido.innerHTML = html;
                } else {
                    contenido.innerHTML = `
                    <div class="sin-resultados">
                        <h4>El número <strong>${numero}</strong> no aparece en el rango de fechas seleccionado.</h4>
                    </div>
                `;
                }

                modal.style.display = 'flex';
            }

            function resaltarEnCalendario() {
                if (!numeroBuscadoActual) return;

                const todosNumeros = document.querySelectorAll('.numero');
                let encontrados = 0;

                todosNumeros.forEach(numeroElement => {
                    const textoNumero = numeroElement.textContent.trim();
                    const numero = parseInt(textoNumero);

                    if (numero === numeroBuscadoActual) {
                        numeroElement.classList.add('numero-encontrado');
                        encontrados++;
                    }
                });

                cerrarModalBuscar();

                if (encontrados > 0) {
                    mostrarMensaje(`🔍 Número ${numeroBuscadoActual} resaltado (${encontrados} encontrados)`);
                } else {
                    mostrarMensaje(`❌ Número ${numeroBuscadoActual} no encontrado`);
                }
            }

            // FUNCIÓN PARA DESMARCAR NÚMEROS - CORREGIDA
            function desmarcarNumeros() {
                // Simplemente regenerar los días para restaurar todos los colores
                generarDias();
                cerrarModalBuscar();
                mostrarMensaje('✅ Números desmarcados y colores restaurados');
            }

            function cerrarModalBuscar() {
                document.getElementById('modalBuscar').style.display = 'none';
            }

            async function renderizarSantaRosa() {
                const contenedor = document.getElementById('seccion-santa-rosa');
                if (!contenedor) return;

                // 1. PROCESAR ASIGNACIONES ACTUALES - DISEÑO PREMIUM
                let htmlActual = procesarDatosSantaRosa(numerosResaltados, "🚌 Unidades Santa Rosa (En Curso)", false, db_unidades_status);

                // 2. PROCESAR ASIGNACIONES DE CONSULTA - DISEÑO DE HISTORIAL
                let htmlConsulta = "";
                if (numerosResaltados_consulta && Object.keys(numerosResaltados_consulta).length > 0) {
                    htmlConsulta = procesarDatosSantaRosa(numerosResaltados_consulta, "📜 Unidades asignadas a Santa Rosa en pizarra anterior", true, {});
                } else {
                    htmlConsulta = `
                        <div id="wrapper-consulta-historica" style="padding: 20px; text-align: center; border: 2px dashed #cbd5e0; border-radius: 12px; background: #f7fafc; margin-top: 15px; transition: all 0.3s ease;">
                            <p style="margin-bottom: 12px; color: #4a5568; font-size: 0.95em; font-weight: 500;">
                                📡 ¿Deseas consultar la secuencia de la pizarra anterior?
                            </p>
                            <button onclick="consultarSantaRosaAnterior(event)" class="btn-info" style="font-size: 0.85em; padding: 8px 20px; border-radius: 8px; box-shadow: 0 2px 5px rgba(0,0,0,0.1); border: none; cursor: pointer;">
                                📥 Ver unidades asignadas a Santa Rosa en la pizarra anterior
                            </button>
                        </div>
                    `;
                }

                if (!htmlActual && !htmlConsulta) {
                    contenedor.style.display = 'none';
                    return;
                }

                contenedor.style.display = 'block';
                contenedor.innerHTML = `
                    <div style="display: grid; grid-template-columns: 1fr; gap: 15px;">
                        ${htmlActual}
                        ${htmlConsulta}
                    </div>
                `;
            }

            // Nueva función para consultar específicamente los datos de Santa Rosa del último registro
            async function consultarSantaRosaAnterior(event) {
                if (event) event.preventDefault();

                const wrapper = document.getElementById('wrapper-consulta-historica');
                if (wrapper) wrapper.innerHTML = '<p style="color: #17a2b8;">⏳ Consultando pizarra previa en Supabase...</p>';

                try {
                    // Obtener fechas actuales para excluir el registro que estamos trabajando
                    const fInicioUI = document.getElementById('fechaInicio')?.value;
                    const fFinUI = document.getElementById('fechaFin')?.value;
                    const idActual = (fInicioUI && fFinUI) ? `${fInicioUI.replace(/-/g, '')}-${fFinUI.replace(/-/g, '')}` : "";

                    // Buscamos el registro más reciente que NO sea el que tenemos abierto
                    let query = supabaseClient
                        .from('pizarra_datos')
                        .select('data, id, updated_at')
                        .order('updated_at', { ascending: false });

                    if (idActual) {
                        query = query.neq('id', idActual);
                    }

                    const { data, error } = await query.limit(1).maybeSingle();

                    if (error) throw error;

                    if (data && data.data) {
                        const registro = typeof data.data === 'string' ? JSON.parse(data.data) : data.data;

                        // Extraer solo la parte de Santa Rosa (resaltados)
                        const historico = registro.numerosResaltados || registro.resaltados || {};

                        if (Object.keys(historico).length > 0) {
                            numerosResaltados_consulta = historico;
                            // También respaldar intercambios de esa pizarra para consulta completa
                            if (registro.intercambios || registro.db_intercambios) {
                                db_intercambios_consulta = registro.intercambios || registro.db_intercambios;
                                localStorage.setItem('db_intercambios_consulta', JSON.stringify(db_intercambios_consulta));
                            }

                            localStorage.setItem('numerosResaltados_consulta', JSON.stringify(numerosResaltados_consulta));

                            mostrarMensaje(`✅ Se cargaron los datos de referencia (Pizarra: ${data.id})`);
                            renderizarSantaRosa();
                        } else {
                            mostrarMensaje('ℹ️ La pizarra previa encontrada no tiene unidades resaltadas.');
                            if (wrapper) wrapper.innerHTML = '<p style="color: #666;">Pizarra previa sin resaltados.</p>';
                        }
                    } else {
                        mostrarMensaje('ℹ️ No se encontraron registros de otras pizarras previas.');
                        if (wrapper) wrapper.innerHTML = '<p style="color: #e74c3c;">No hay registros previos distintos al actual.</p>';
                    }
                } catch (err) {
                    console.error("Error al consultar Santa Rosa histórico:", err);
                    mostrarMensaje('❌ Error al realizar la consulta a Supabase.');
                    renderizarSantaRosa();
                }
            }

            function procesarDatosSantaRosa(sourceData, titulo, esConsulta = false, statusUnidades = {}) {
                if (!sourceData || Object.keys(sourceData).length === 0) return "";

                let todasManana = []; // Azules
                let todasTarde = [];  // Amarillas

                let fechasConResaltados = Object.keys(sourceData).sort();

                for (const fechaStr of fechasConResaltados) {
                    const resaltadosEnFecha = sourceData[fechaStr];
                    const [y, m, d] = fechaStr.split('-').map(Number);
                    const fechaDate = new Date(y, m - 1, d);
                    const nombreDia = diasSemana[fechaDate.getDay()];

                    let azules = [];
                    let amarillos = [];

                    for (const [numeroStr, color] of Object.entries(resaltadosEnFecha)) {
                        let numero = parseInt(numeroStr);
                        if (color === 'azul') azules.push(numero);
                        if (color === 'amarillo') amarillos.push(numero);
                    }

                    azules.forEach(n => todasManana.push({ numero: n, dia: nombreDia }));
                    amarillos.forEach(n => todasTarde.push({ numero: n, dia: nombreDia }));
                }

                if (todasManana.length === 0 && todasTarde.length === 0) return "";

                // ESTILOS DINÁMICOS
                const cardBg = esConsulta ? "#ffffff" : "#ffffff";
                const cardBorder = esConsulta ? "1px solid #e2e8f0" : "2px solid #ebf8ff";
                const sideColor = esConsulta ? "#718096" : "#3182ce";
                const titleColor = esConsulta ? "#4a5568" : "#2b6cb0";
                const opacity = esConsulta ? "0.85" : "1";
                const badgeText = esConsulta ? "LECTURA" : "ACTIVO";
                const badgeBg = esConsulta ? "#edf2f7" : "#ebf8ff";
                const badgeColor = esConsulta ? "#4a5568" : "#3182ce";

                let html = `
                    <div style="background: ${cardBg}; border: ${cardBorder}; border-left: 5px solid ${sideColor}; padding: 18px; margin-bottom: 5px; border-radius: 12px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); position: relative; overflow: hidden; opacity: ${opacity};">
                        
                        <!-- Etiqueta de estado -->
                        <div style="position: absolute; top: 12px; right: 15px; background: ${badgeBg}; color: ${badgeColor}; font-size: 0.65em; font-weight: 800; padding: 3px 8px; border-radius: 20px; letter-spacing: 0.5px;">
                            ${badgeText}
                        </div>

                        <h4 style="color: ${titleColor}; margin: 0 0 15px 0; font-size: 1.05em; font-weight: 700; display: flex; align-items: center; gap: 8px;">
                            ${titulo}
                        </h4>
                        
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                `;

                // Columna Mañana
                html += `<div style="display: flex; flex-direction: column; gap: 8px;">`;
                if (todasManana.length > 0) {
                    html += `
                        <div style="background: #f0f7ff; border: 1px solid #bee3f8; border-radius: 10px; padding: 10px; height: 100%;">
                            <div style="color: #2b6cb0; font-size: 0.75em; font-weight: 700; text-transform: uppercase; margin-bottom: 8px; display: flex; align-items: center; gap: 5px;">
                                <span style="width: 8px; height: 8px; background: #3182ce; border-radius: 50%;"></span> Mañana
                            </div>
                            <div style="display: flex; flex-wrap: wrap; gap: 6px;">
                                ${todasManana.map(item => {
                        const status = statusUnidades[item.numero];
                        let extraStyle = '';
                        if (status === 'inhabilitada') extraStyle = 'background: #dc3545; border-color: #dc3545; color: white;';
                        else if (status === 'no_santa_rosa') extraStyle = 'background: #555; border-color: #555; color: white;';

                        return `
                                    <div style="display: flex; flex-direction: column; align-items: center; background: white; border: 1px solid #90cdf4; border-radius: 8px; padding: 4px 8px; min-width: 35px; box-shadow: 0 1px 2px rgba(0,0,0,0.05); ${extraStyle}">
                                        <span style="font-weight: 800; font-size: 0.9em; ${extraStyle ? 'color: inherit;' : 'color: #2c5282;'}">${item.numero}</span>
                                        <span style="font-size: 0.6em; text-transform: uppercase; ${extraStyle ? 'color: inherit;' : 'color: #718096;'}">${item.dia.substring(0, 3)}</span>
                                    </div>`;
                    }).join('')}
                            </div>
                        </div>
                    `;
                } else {
                    html += `<div style="background: #f7fafc; border: 1px dashed #e2e8f0; border-radius: 10px; padding: 15px; text-align: center; color: #a0aec0; font-size: 0.75em;">Sin asignaciones</div>`;
                }
                html += `</div>`;

                // Columna Tarde
                html += `<div style="display: flex; flex-direction: column; gap: 8px;">`;
                if (todasTarde.length > 0) {
                    html += `
                        <div style="background: #fffdf2; border: 1px solid #fefcbf; border-radius: 10px; padding: 10px; height: 100%;">
                            <div style="color: #b7791f; font-size: 0.75em; font-weight: 700; text-transform: uppercase; margin-bottom: 8px; display: flex; align-items: center; gap: 5px;">
                                <span style="width: 8px; height: 8px; background: #ecc94b; border-radius: 50%;"></span> Tarde
                            </div>
                            <div style="display: flex; flex-wrap: wrap; gap: 6px;">
                                ${todasTarde.map(item => {
                        const status = statusUnidades[item.numero];
                        let extraStyle = '';
                        if (status === 'inhabilitada') extraStyle = 'background: #dc3545; border-color: #dc3545; color: white;';
                        else if (status === 'no_santa_rosa') extraStyle = 'background: #555; border-color: #555; color: white;';

                        return `
                                    <div style="display: flex; flex-direction: column; align-items: center; background: white; border: 1px solid #f6e05e; border-radius: 8px; padding: 4px 8px; min-width: 35px; box-shadow: 0 1px 2px rgba(0,0,0,0.05); ${extraStyle}">
                                        <span style="font-weight: 800; font-size: 0.9em; ${extraStyle ? 'color: inherit;' : 'color: #744210;'}">${item.numero}</span>
                                        <span style="font-size: 0.6em; text-transform: uppercase; ${extraStyle ? 'color: inherit;' : 'color: #718096;'}">${item.dia.substring(0, 3)}</span>
                                    </div>`;
                    }).join('')}
                            </div>
                        </div>
                    `;
                } else {
                    html += `<div style="background: #f7fafc; border: 1px dashed #e2e8f0; border-radius: 10px; padding: 15px; text-align: center; color: #a0aec0; font-size: 0.75em;">Sin asignaciones</div>`;
                }
                html += `</div>`;

                html += `</div></div>`;
                return html;
            }



            // NUEVA FUNCIÓN: Actualizar la distribución de unidades por día de forma dinámica
            function actualizarDistribucionDinamica() {
                try {
                    const distribucionContainer = document.getElementById('distribucionDinamica');
                    if (!distribucionContainer) return;

                    const dInicio = new Date(fechaInicio);
                    const dFin = new Date(fechaFin);
                    if (isNaN(dInicio.getTime()) || isNaN(dFin.getTime())) return;

                    dInicio.setHours(12, 0, 0, 0);
                    dFin.setHours(12, 0, 0, 0);

                    let idx = parseInt(indiceInicioGlobal) || 0;
                    const diffTime = Math.abs(dFin - dInicio);
                    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

                    if (diffDays > 45) return;

                    const summary = {};
                    diasSemana.forEach(d => summary[d] = []);

                    const seqLocal = Array.isArray(secuenciaCompleta) ? secuenciaCompleta : [];
                    const delLocal = Array.isArray(numerosEliminados) ? numerosEliminados.map(Number) : [];

                    for (let i = 0; i < diffDays; i++) {
                        const dIdx = dInicio.getDay();
                        const dNom = diasSemana[dIdx];
                        const k = `${dInicio.getFullYear()}-${(dInicio.getMonth() + 1).toString().padStart(2, '0')}-${dInicio.getDate().toString().padStart(2, '0')}`;

                        const nums = obtenerNumerosDia(idx, dIdx);
                        let count = 0;
                        nums.forEach(n => {
                            let f = n;
                            if (db_intercambios && db_intercambios[k]) {
                                const s = db_intercambios[k][n] || (db_intercambios[k].original === n ? db_intercambios[k] : null);
                                if (s) f = s.reemplazo;
                            }
                            if (!delLocal.includes(Number(f))) count++;
                        });

                        if (summary[dNom]) summary[dNom].push(count);
                        idx = (idx + nums.length) % (seqLocal.length || 1);
                        dInicio.setDate(dInicio.getDate() + 1);
                    }

                    const blocks = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
                        .filter(d => summary[d] && summary[d].length > 0)
                        .map(d => `<span style="white-space:nowrap">${d}(${[...new Set(summary[d])].join(', ')})</span>`);

                    distribucionContainer.innerHTML = '<strong>📋 Distribución por día:</strong> ' + (blocks.length > 0 ? blocks.join(' | ') : 'Sin datos');
                } catch (err) {
                    console.error("Error en distribución:", err);
                }
            }


            function obtenerNumerosDia(indiceInicio, diaSemana) {
                let cantidadNumeros = numerosPorDia[diaSemana];
                let numerosDia = [];

                for (let i = 0; i < cantidadNumeros; i++) {
                    let indiceReal = (indiceInicio + i) % secuenciaCompleta.length;
                    numerosDia.push(secuenciaCompleta[indiceReal]);
                }

                return numerosDia;
            }

            function generarDias() {
                const container = document.getElementById('dias-container');
                const estadisticas = document.getElementById('estadisticas');

                container.innerHTML = '';

                let fechaActual = new Date(fechaInicio);
                // Normalizar a mediodía para evitar desfases por zona horaria
                fechaActual.setHours(12, 0, 0, 0);

                let indiceSecuencia = indiceInicioGlobal;
                let totalDias = 0;
                let totalNumerosMostrados = 0;

                const diffTime = Math.abs(fechaFin - fechaInicio);
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

                for (let i = 0; i < diffDays; i++) {
                    const diaSemana = fechaActual.getDay();
                    const nombreDia = diasSemana[diaSemana];
                    const numerosDia = obtenerNumerosDia(indiceSecuencia, diaSemana);
                    const y0 = fechaActual.getFullYear();
                    const m0 = (fechaActual.getMonth() + 1).toString().padStart(2, '0');
                    const d0 = fechaActual.getDate().toString().padStart(2, '0');
                    const fechaKey = `${y0}-${m0}-${d0}`;
                    const fechaCorta = fechaActual.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' });

                    const diaElement = document.createElement('div');
                    diaElement.className = 'dia';
                    diaElement.id = 'dia-' + fechaKey;

                    // Verificar si es feriado
                    const esFeriado = esFeriadoVenezuela(fechaActual);
                    const claseFeriado = esFeriado ? 'fecha-feriado' : '';

                    if (numerosDia.length > 0) {
                        diaElement.innerHTML = `
                        <h3>${nombreDia}<span class="fecha-impresion ${claseFeriado}">${fechaCorta}</span></h3>
                        <div class="dia-fecha ${claseFeriado}">${formatearFecha(fechaActual)}</div>
                        <div class="numeros-grid">
                            ${esModoLectura ? generarHTMLNumerosSoloLectura(numerosDia, fechaKey) : generarHTMLNumeros(numerosDia, fechaKey)}
                        </div>
                        <div class="rango-dias">
                            ${numerosDia.length} Unidades | Posiciones: ${indiceSecuencia + 1}-${indiceSecuencia + numerosDia.length}
                        </div>
                        <div class="leyenda-dia no-print" style="font-size: 0.75em; color: #6c757d; text-align: center; margin-top: 8px; padding-top: 8px; border-top: 1px solid #f0f0f0;">
                            Leyenda: 🔵 Turno Mañana | 🟡 Turno Tarde | Otro color Cambio de Unidades
                        </div>
                    `;

                        totalNumerosMostrados += numerosDia.length;
                        indiceSecuencia = (indiceSecuencia + numerosDia.length) % secuenciaCompleta.length;
                    } else {
                        diaElement.innerHTML = `
                        <h3>${nombreDia}<span class="fecha-impresion ${claseFeriado}">${fechaCorta}</span></h3>
                        <div class="dia-fecha ${claseFeriado}">${formatearFecha(fechaActual)}</div>
                        <div class="sin-numeros">No hay números disponibles</div>
                        <div class="leyenda-dia no-print" style="font-size: 0.75em; color: #6c757d; text-align: center; margin-top: 8px; padding-top: 8px; border-top: 1px solid #f0f0f0;">
                            Leyenda: 🔵 Turno Mañana | 🟡 Turno Tarde | 🔴 Intercambiado
                        </div>
                    `;
                    }

                    container.appendChild(diaElement);
                    totalDias++;
                    fechaActual.setDate(fechaActual.getDate() + 1);
                }

                if (!esModoLectura) {
                    estadisticas.innerHTML = `
                    <strong>📊 Estadísticas:</strong> 
                    ${totalDias} días | ${totalNumerosMostrados} números | 
                    ${numerosEliminados.length} eliminados | ${numerosNuevos.length} nuevos
                `;
                }

                guardarDatos();
                try {
                    actualizarFechasResaltado();
                } catch (e) { console.error("Error en actualizarFechasResaltado:", e); }

                try {
                    generarSecuenciaVisual();
                } catch (e) { console.error("Error en generarSecuenciaVisual:", e); }

                try {
                    renderizarSantaRosa();
                } catch (e) { console.error("Error en renderizarSantaRosa:", e); }
            }

            // NUEVA FUNCIÓN: Actualizar las fechas de resaltado basadas en fechaInicio
            function actualizarFechasResaltado() {
                if (!fechaInicio) return;

                // 1. Limpiar todos los campos y resetear estados primero
                for (let i = 1; i <= 20; i++) {
                    const el = document.getElementById('fechaResaltar' + i);
                    if (el) {
                        el.value = '';
                        el.disabled = false;
                    }
                    const inputAzul = document.getElementById('numeroAzul' + i);
                    const inputAmarillo = document.getElementById('numeroAmarillo' + i);
                    if (inputAzul) inputAzul.disabled = false;
                    if (inputAmarillo) inputAmarillo.disabled = false;

                    // Resetear color de encabezado
                    const header = document.querySelector(`#fechaResaltar${i}`)?.closest('.columna-resaltado')?.querySelector('h4');
                    if (header) header.classList.remove('fecha-feriado');
                }

                // 2. Determinar el punto de inicio real
                let fechaCursor = new Date(fechaInicio);
                let diaSemana = fechaCursor.getDay(); // 0=Dom, 1=Lun, ..., 6=Sab
                let indiceInicio = 1;

                if (diaSemana === 0 || diaSemana === 6) {
                    // Si empieza en fin de semana, saltar al lunes siguiente y empezar en campo 1
                    while (fechaCursor.getDay() === 0 || fechaCursor.getDay() === 6) {
                        fechaCursor.setDate(fechaCursor.getDate() + 1);
                    }
                    indiceInicio = 1;
                } else {
                    // Si es día hábil, alinear con el campo correspondiente (1=Lun...5=Vie)
                    indiceInicio = diaSemana;
                }

                // 3. Llenar los campos a partir del índice calculado
                for (let i = indiceInicio; i <= 20; i++) {
                    const el = document.getElementById('fechaResaltar' + i);
                    if (el) {
                        const columna = el.closest('.columna-resaltado');
                        const header = columna ? columna.querySelector('h4') : null;
                        const inputAzul = document.getElementById('numeroAzul' + i);
                        const inputAmarillo = document.getElementById('numeroAmarillo' + i);

                        // Saltar fines de semana para que los campos Lunes siempre sean Lunes
                        while (fechaCursor.getDay() === 0 || fechaCursor.getDay() === 6) {
                            fechaCursor.setDate(fechaCursor.getDate() + 1);
                        }

                        el.value = formatDateForInput(fechaCursor);

                        // Marcar y bloquear si es feriado
                        if (esFeriadoVenezuela(fechaCursor)) {
                            if (header) header.classList.add('fecha-feriado');
                            el.disabled = true;
                            if (inputAzul) inputAzul.disabled = true;
                            if (inputAmarillo) inputAmarillo.disabled = true;
                        }

                        fechaCursor.setDate(fechaCursor.getDate() + 1);
                    }
                }
            }

            // NUEVA FUNCIÓN: Detectar si una fecha es feriado en Venezuela (incluye 2026)
            function esFeriadoVenezuela(fecha) {
                const mes = fecha.getMonth() + 1; // 1-12
                const dia = fecha.getDate();
                const año = fecha.getFullYear();

                // Feriados Fijos
                const feriadosFijos = [
                    { mes: 1, dia: 1 },   // Año Nuevo
                    { mes: 4, dia: 19 },  // Proclamación de la Independencia
                    { mes: 5, dia: 1 },   // Día del Trabajador
                    { mes: 6, dia: 24 },  // Batalla de Carabobo
                    { mes: 7, dia: 5 },   // Día de la Independencia
                    { mes: 7, dia: 24 },  // Natalicio de Simón Bolívar
                    { mes: 10, dia: 12 }, // Día de la Resistencia Indígena
                    { mes: 12, dia: 24 }, // Víspera de Navidad
                    { mes: 12, dia: 25 }, // Navidad
                    { mes: 12, dia: 31 }  // Fin de Año
                ];

                // Feriados Variables (Cálculo específico para 2026)
                if (año === 2026) {
                    // Carnaval 2026: 16 y 17 de febrero
                    if (mes === 2 && (dia === 16 || dia === 17)) return true;
                    // Semana Santa 2026: 2 y 3 de abril (Jueves y Viernes Santo)
                    if (mes === 4 && (dia === 2 || dia === 3)) return true;
                }

                // Verificar feriados fijos
                return feriadosFijos.some(f => f.mes === mes && f.dia === dia);
            }

            function generarHTMLNumeros(numeros, fechaKey) {
                return numeros.map(numero => {
                    let numeroMostrar = numero;
                    let clases = 'numero';
                    let nota = '';

                    // Aplicar intercambios primero
                    let swapData = null;
                    if (db_intercambios[fechaKey]) {
                        if (db_intercambios[fechaKey][numero]) swapData = db_intercambios[fechaKey][numero];
                        else if (db_intercambios[fechaKey].original === numero) swapData = db_intercambios[fechaKey];
                    }

                    if (swapData) {
                        numeroMostrar = swapData.reemplazo;
                        clases += ' numero-intercambiado';
                        nota = `data-tooltip="${swapData.nota}" title="${swapData.nota}"`;

                        // Aplicar color dinámico si existe
                        if (swapData.color) {
                            return `<div class="${clases}" ${nota} onclick="toggleNumero(${numeroMostrar})" style="background: ${swapData.color} !important; border: 2px solid rgba(255,255,255,0.2) !important; color: white !important; box-shadow: 0 4px 8px rgba(0,0,0,0.15);">${numeroMostrar}</div>`;
                        }
                    }

                    const estaEliminado = numerosEliminados.includes(numeroMostrar);
                    const esNuevo = numerosNuevos.includes(numeroMostrar);

                    if (estaEliminado) clases += ' numero-eliminado';
                    if (esNuevo) clases += ' numero-nuevo';
                    if (numeroMostrar === numeroBuscadoActual) clases += ' numero-encontrado';

                    if (numerosResaltados[fechaKey] && numerosResaltados[fechaKey][numeroMostrar]) {
                        const colorResaltado = numerosResaltados[fechaKey][numeroMostrar];
                        clases += ` numero-${colorResaltado}`;
                    }

                    return `<div class="${clases}" ${nota} data-num="${numeroMostrar}" onclick="toggleNumero(${numeroMostrar})">${numeroMostrar}</div>`;
                }).join('');
            }

            function generarHTMLNumerosSoloLectura(numeros, fechaKey) {
                return numeros.map(numero => {
                    let numeroMostrar = numero;
                    let clases = 'numero';
                    let nota = '';

                    // Aplicar intercambios primero
                    let swapData = null;
                    if (db_intercambios[fechaKey]) {
                        if (db_intercambios[fechaKey][numero]) swapData = db_intercambios[fechaKey][numero];
                        else if (db_intercambios[fechaKey].original === numero) swapData = db_intercambios[fechaKey];
                    }

                    if (swapData) {
                        numeroMostrar = swapData.reemplazo;
                        clases += ' numero-intercambiado';
                        nota = `data-tooltip="${swapData.nota}" title="${swapData.nota}"`;

                        // Aplicar color dinámico si existe
                        if (swapData.color) {
                            return `<div class="${clases}" ${nota} style="background: ${swapData.color} !important; border: 2px solid rgba(255,255,255,0.2) !important; color: white !important;">${numeroMostrar}</div>`;
                        }
                    }

                    const estaEliminado = numerosEliminados.includes(numeroMostrar);
                    const esNuevo = numerosNuevos.includes(numeroMostrar);

                    if (estaEliminado) clases += ' numero-eliminado';
                    if (esNuevo) clases += ' numero-nuevo';
                    if (numeroMostrar === numeroBuscadoActual) clases += ' numero-encontrado';

                    if (numerosResaltados[fechaKey] && numerosResaltados[fechaKey][numeroMostrar]) {
                        const colorResaltado = numerosResaltados[fechaKey][numeroMostrar];
                        clases += ` numero-${colorResaltado}`;
                    }

                    return `<div class="${clases}" ${nota}>${numeroMostrar}</div>`;
                }).join('');
            }

            function formatearFecha(fecha) {
                return fecha.toLocaleDateString('es-ES', {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                });
            }

            function toggleNumero(numero) {
                if (esModoLectura) return; // No hacer nada en modo lectura

                const index = numerosEliminados.indexOf(numero);

                if (index === -1) {
                    numerosEliminados.push(numero);
                } else {
                    numerosEliminados.splice(index, 1);
                }

                guardarDatos();
                generarDias();
                generarSecuenciaVisual(); // Actualizar visualización de secuencia

                mostrarMensaje(`✅ ${numero} ${index === -1 ? 'eliminado' : 'restaurado'}`);
            }

            function reiniciarSecuencia() {
                if (confirm('¿Estás seguro de que quieres reiniciar toda la secuencia a los valores iniciales?\n\nSe perderán todos los cambios actuales del tablero, pero los intercambios y turnos registrados quedarán guardados como consulta.')) {

                    // Respaldar datos actuales para consulta antes de limpiar
                    try {
                        if (Object.keys(db_intercambios).length > 0) {
                            db_intercambios_consulta = { ...db_intercambios };
                            localStorage.setItem('db_intercambios_consulta', JSON.stringify(db_intercambios_consulta));
                        }
                        if (Object.keys(numerosResaltados).length > 0) {
                            numerosResaltados_consulta = { ...numerosResaltados };
                            localStorage.setItem('numerosResaltados_consulta', JSON.stringify(numerosResaltados_consulta));
                        }
                    } catch (e) {
                        console.error("Error al respaldar datos:", e);
                    }

                    secuenciaCompleta = [
                        1, 2, 17, 8, 14, 92, 15, 19, 16, 23, 56, 20, 21, 35, 13, 25, 24, 69, 36, 22, 29, 47, 34, 41, 33, 48, 44, 38, 100, 50, 39, 60, 51, 61, 54, 62, 42, 64, 49, 12, 45, 75, 6, 77, 27, 46, 70, 66, 78, 57, 81, 72, 73, 58, 89, 79, 86, 83, 59, 11, 95, 90, 87, 94, 96, 68, 97, 103, 91, 63, 55, 99, 102, 101, 28, 52, 93, 9, 67, 4, 7
                    ];

                    numerosEliminados = [];
                    numerosNuevos = [];
                    numerosResaltados = {};
                    db_intercambios = {};
                    indiceInicioGlobal = 0;

                    // Limpiar campos de la interfaz para Intercambios (Swap)
                    if (document.getElementById('sw_u1')) document.getElementById('sw_u1').value = '';
                    if (document.getElementById('sw_f1')) document.getElementById('sw_f1').innerHTML = '<option value="">Fecha A</option>';
                    if (document.getElementById('sw_u2')) document.getElementById('sw_u2').value = '';
                    if (document.getElementById('sw_f2')) document.getElementById('sw_f2').innerHTML = '<option value="">Fecha B</option>';

                    // Limpiar campos de la interfaz para Resaltado (Santa Rosa)
                    for (let i = 1; i <= 20; i++) {
                        const azul = document.getElementById('numeroAzul' + i);
                        const amarillo = document.getElementById('numeroAmarillo' + i);
                        if (azul) {
                            azul.value = '';
                            azul.style.backgroundColor = '';
                            azul.style.color = '';
                        }
                        if (amarillo) {
                            amarillo.value = '';
                            amarillo.style.backgroundColor = '';
                            amarillo.style.color = '';
                        }
                    }

                    // Limpiar otros campos de búsqueda
                    if (document.getElementById('numeroBuscar')) document.getElementById('numeroBuscar').value = '';
                    if (document.getElementById('numeroInicio')) document.getElementById('numeroInicio').value = '';

                    const hoy = new Date();
                    fechaInicio = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
                    fechaFin = new Date(fechaInicio);
                    fechaFin.setDate(fechaFin.getDate() + 6);
                    totalDiasMostrar = 7;

                    document.getElementById('fechaInicio').value = formatDateForInput(fechaInicio);
                    document.getElementById('fechaFin').value = formatDateForInput(fechaFin);
                    document.getElementById('diasMostrar').value = totalDiasMostrar;

                    guardarDatos();
                    // Sincronizar el reinicio con la base de datos
                    guardarEstadoTotal();
                    generarDias();
                    generarSecuenciaVisual();
                    actualizarDistribucionDinamica();
                    renderizarSantaRosa(); // Mostrará datos de consulta si existen

                    mostrarMensaje('✅ Pizarra reiniciada. Se mantienen intercambios y asignaciones como consulta.');
                }
            }

            function imprimirSecuencia() {
                mostrarMensaje('🖨️ Preparando impresión...');
                setTimeout(() => {
                    window.print();
                }, 500);
            }

            function guardarDatos() {
                if (esModoLectura) return;

                localStorage.setItem('secuenciaCompleta', JSON.stringify(secuenciaCompleta));
                localStorage.setItem('numerosEliminados', JSON.stringify(numerosEliminados));
                localStorage.setItem('numerosNuevos', JSON.stringify(numerosNuevos));
                localStorage.setItem('numerosResaltados', JSON.stringify(numerosResaltados));
                localStorage.setItem('db_intercambios', JSON.stringify(db_intercambios || {}));
                localStorage.setItem('db_unidades_status', JSON.stringify(db_unidades_status || {}));
                localStorage.setItem('fechaInicio', fechaInicio ? (fechaInicio.toISOString ? fechaInicio.toISOString() : fechaInicio) : '');
                localStorage.setItem('fechaFin', fechaFin ? (fechaFin.toISOString ? fechaFin.toISOString() : fechaFin) : '');
                localStorage.setItem('totalDiasMostrar', totalDiasMostrar);
                localStorage.setItem('indiceInicioGlobal', indiceInicioGlobal);

                actualizarListaEliminados();
                // Eliminamos la llamada automática a guardarEstadoTotal para evitar bloqueos
            }

            function actualizarListaEliminados() {
                if (esModoLectura) return; // No actualizar en modo lectura

                const listaEliminados = document.getElementById('listaEliminados');
                const contenidoEliminados = document.getElementById('contenidoEliminados');

                if (numerosEliminados.length > 0) {
                    listaEliminados.style.display = 'block';
                    contenidoEliminados.innerHTML = numerosEliminados.map(num =>
                        `<span class="numero-eliminado-lista">${num}</span>`
                    ).join('');
                } else {
                    listaEliminados.style.display = 'none';
                }
            }

            function mostrarMensaje(texto) {
                const mensaje = document.getElementById('mensajeFlotante');
                mensaje.textContent = texto;
                mensaje.classList.add('mostrar');

                setTimeout(() => {
                    mensaje.classList.remove('mostrar');
                }, 3000);
            }

            // Funciones de modales
            function mostrarModalPosicion() {
                document.getElementById('modalPosicion').style.display = 'flex';
            }

            function cerrarModalPosicion() {
                document.getElementById('modalPosicion').style.display = 'none';
            }

            function mostrarModalEliminar() {
                document.getElementById('modalEliminar').style.display = 'flex';
            }

            function cerrarModalEliminar() {
                document.getElementById('modalEliminar').style.display = 'none';
            }

            function mostrarAyuda() {
                document.getElementById('modalAyuda').style.display = 'flex';
            }

            function cerrarModalAyuda() {
                document.getElementById('modalAyuda').style.display = 'none';
            }

            // ========== Gestión de Usuarios (Supabase) ==========
            const TABLA_USUARIOS = 'usuarios';
            const ROLES_PERMITIDOS = ['presidente', 'administrador', 'vicepresidente', 'secretario'];

            function abrirModalUsuarios() {
                // RBAC quirúrgico: solo administrador
                try {
                    const sesionStr = sessionStorage.getItem('sesion_usuario');
                    const sesion = sesionStr ? JSON.parse(sesionStr) : null;
                    if (!sesion || sesion.rol !== 'administrador') {
                        alert('Acceso restringido: Solo el administrador puede gestionar usuarios.');
                        return;
                    }
                } catch (e) {
                    console.error("Error validando rol:", e);
                    return;
                }

                document.getElementById('modalUsuarios').style.display = 'flex';
                cambiarTabUsuarios('listado');
                cargarSelectUsuarios();
            }

            function cerrarModalUsuarios() {
                document.getElementById('modalUsuarios').style.display = 'none';
            }

            function cerrarSesion() {
                sessionStorage.removeItem('sesion_usuario');
                window.location.replace('index.html');
            }

            function cambiarTabUsuarios(tab) {
                document.querySelectorAll('.tab-usuario').forEach(t => t.classList.remove('activa'));
                document.querySelectorAll('.panel-usuario').forEach(p => p.classList.remove('activo'));
                const tabEl = document.querySelector('.tab-usuario[data-tab="' + tab + '"]');
                const panelEl = document.getElementById('panel-' + tab);
                if (tabEl) tabEl.classList.add('activa');
                if (panelEl) panelEl.classList.add('activo');
                if (tab === 'listado') cargarListadoUsuarios();
                if (tab === 'modificar' || tab === 'eliminar') cargarSelectUsuarios();
            }

            async function cargarListadoUsuarios() {
                const contenedor = document.getElementById('listadoUsuarios');
                contenedor.innerHTML = '<p class="texto-ayuda">Cargando...</p>';
                try {
                    const { data, error } = await supabaseClient.from(TABLA_USUARIOS).select('id, nombre, email, rol, created_at').order('created_at', { ascending: false });
                    if (error) throw error;
                    if (!data || data.length === 0) {
                        contenedor.innerHTML = '<p class="texto-ayuda">No hay usuarios registrados.</p>';
                        return;
                    }
                    let html = '<table><thead><tr><th>Nombre</th><th>Correo (usuario)</th><th>Rol</th><th>Registro</th></tr></thead><tbody>';
                    data.forEach(u => {
                        const fecha = u.created_at ? new Date(u.created_at).toLocaleDateString() : '-';
                        html += '<tr><td>' + (u.nombre || '-') + '</td><td>' + (u.email || '-') + '</td><td>' + (u.rol || '-') + '</td><td>' + fecha + '</td></tr>';
                    });
                    html += '</tbody></table>';
                    contenedor.innerHTML = html;
                } catch (e) {
                    console.error("Error en listado:", e);
                    contenedor.innerHTML = '<p class="texto-ayuda" style="color:#c82333;">Error: ' + (e.message || e) + '. Crea la tabla "usuarios" en Supabase si no existe.</p>';
                    alert('No se pudo cargar el listado de usuarios. Verifica la conexión o si la tabla existe.');
                }
            }

            async function cargarSelectUsuarios() {
                const selectMod = document.getElementById('usuarioSelectModificar');
                const selectElim = document.getElementById('usuarioSelectEliminar');
                const opts = '<option value="">-- Seleccionar --</option>';
                try {
                    const { data, error } = await supabaseClient.from(TABLA_USUARIOS).select('id, nombre, email').order('email');
                    if (error) throw error;
                    let options = opts;
                    if (data && data.length) data.forEach(u => {
                        const label = (u.email || u.nombre || u.id).toString();
                        options += '<option value="' + u.id + '">' + label + '</option>';
                    });
                    selectMod.innerHTML = options;
                    selectElim.innerHTML = options;
                } catch (e) {
                    console.error("Error en select:", e);
                    selectMod.innerHTML = opts;
                    selectElim.innerHTML = opts;
                    alert('No se pudieron cargar los selectores de usuarios.');
                }
            }

            async function registrarUsuario() {
                const nombre = (document.getElementById('usuarioNombreNuevo').value || '').trim();
                const email = (document.getElementById('usuarioEmailNuevo').value || '').trim();
                const password = (document.getElementById('usuarioPasswordNuevo').value || '').trim();
                const rol = (document.getElementById('usuarioRolNuevo').value || '').trim();
                if (!email) {
                    alert('El correo (nombre de usuario) es obligatorio.');
                    return;
                }
                if (!password) {
                    alert('La contraseña es obligatoria.');
                    return;
                }
                if (!rol || !ROLES_PERMITIDOS.includes(rol)) {
                    alert('Selecciona un rol válido.');
                    return;
                }
                try {
                    const { error } = await supabaseClient.from(TABLA_USUARIOS).insert([{ nombre: nombre || null, email: email, password: password, rol: rol }]);
                    if (error) throw error;
                    alert('Usuario registrado correctamente.');
                    document.getElementById('usuarioNombreNuevo').value = '';
                    document.getElementById('usuarioEmailNuevo').value = '';
                    document.getElementById('usuarioPasswordNuevo').value = '';
                    document.getElementById('usuarioRolNuevo').value = '';
                    cargarSelectUsuarios();
                    cargarListadoUsuarios();
                } catch (e) {
                    alert('Error al registrar: ' + (e.message || e));
                }
            }

            async function cargarDatosUsuarioParaModificar() {
                const id = document.getElementById('usuarioSelectModificar').value;
                if (!id) {
                    document.getElementById('usuarioNombreModificar').value = '';
                    document.getElementById('usuarioEmailModificar').value = '';
                    document.getElementById('usuarioRolModificar').value = '';
                    return;
                }
                try {
                    const { data, error } = await supabaseClient.from(TABLA_USUARIOS).select('nombre, email, rol').eq('id', id).single();
                    if (error) throw error;
                    document.getElementById('usuarioNombreModificar').value = data.nombre || '';
                    document.getElementById('usuarioEmailModificar').value = data.email || '';
                    document.getElementById('usuarioRolModificar').value = data.rol || '';
                } catch (e) {
                    document.getElementById('usuarioNombreModificar').value = '';
                    document.getElementById('usuarioEmailModificar').value = '';
                    document.getElementById('usuarioRolModificar').value = '';
                }
            }

            async function actualizarUsuario() {
                const id = document.getElementById('usuarioSelectModificar').value;
                if (!id) {
                    alert('Selecciona un usuario.');
                    return;
                }
                const nombre = (document.getElementById('usuarioNombreModificar').value || '').trim();
                const email = (document.getElementById('usuarioEmailModificar').value || '').trim();
                const password = (document.getElementById('usuarioPasswordModificar').value || '').trim();
                const rol = (document.getElementById('usuarioRolModificar').value || '').trim();
                if (!email) {
                    alert('El correo (nombre de usuario) es obligatorio.');
                    return;
                }
                if (!rol || !ROLES_PERMITIDOS.includes(rol)) {
                    alert('Selecciona un rol válido.');
                    return;
                }
                try {
                    const obj = { nombre: nombre || null, email: email, rol: rol };
                    if (password) obj.password = password;
                    const { error } = await supabaseClient.from(TABLA_USUARIOS).update(obj).eq('id', id);
                    if (error) throw error;
                    alert('Usuario actualizado.');
                    document.getElementById('usuarioPasswordModificar').value = '';
                    cargarSelectUsuarios();
                    cargarListadoUsuarios();
                } catch (e) {
                    alert('Error al actualizar: ' + (e.message || e));
                }
            }

            async function eliminarUsuario() {
                const id = document.getElementById('usuarioSelectEliminar').value;
                if (!id) {
                    alert('Selecciona un usuario.');
                    return;
                }
                if (!confirm('¿Eliminar este usuario de la base de datos?')) return;
                try {
                    const { error } = await supabaseClient.from(TABLA_USUARIOS).delete().eq('id', id);
                    if (error) throw error;
                    alert('Usuario eliminado.');
                    cargarSelectUsuarios();
                    cargarListadoUsuarios();
                } catch (e) {
                    alert('Error al eliminar: ' + (e.message || e));
                }
            }

            function seleccionarOpcion(opcion) {
                tipoInsercion = opcion;
                document.getElementById('opcionUnaVez').classList.remove('activa');
                document.getElementById('opcionTodas').classList.remove('activa');
                document.getElementById('opcion' + (opcion === 'una-vez' ? 'UnaVez' : 'Todas')).classList.add('activa');
            }

            function seleccionarOpcionEliminar(opcion) {
                tipoEliminacion = opcion;
                document.getElementById('opcionEliminarUna').classList.remove('activa');
                document.getElementById('opcionEliminarTodas').classList.remove('activa');
                document.getElementById('opcionEliminar' + (opcion === 'una-vez' ? 'Una' : 'Todas')).classList.add('activa');
            }

            function agregarNumeroEnPosicion() {
                const numeroAgregar = parseInt(document.getElementById('numeroAgregar').value);
                const posicionReferencia = parseInt(document.getElementById('posicionReferencia').value);

                if (isNaN(numeroAgregar) || numeroAgregar <= 0) {
                    mostrarMensaje('❌ Número inválido');
                    return;
                }

                if (isNaN(posicionReferencia) || posicionReferencia <= 0) {
                    mostrarMensaje('❌ Referencia inválida');
                    return;
                }

                if (secuenciaCompleta.includes(numeroAgregar)) {
                    mostrarMensaje('⚠️ Este número ya existe');
                    return;
                }

                if (tipoInsercion === 'una-vez') {
                    const indiceReferencia = secuenciaCompleta.indexOf(posicionReferencia);

                    if (indiceReferencia === -1) {
                        mostrarMensaje(`❌ ${posicionReferencia} no existe`);
                        return;
                    }

                    secuenciaCompleta.splice(indiceReferencia + 1, 0, numeroAgregar);
                    if (!numerosNuevos.includes(numeroAgregar)) {
                        numerosNuevos.push(numeroAgregar);
                    }
                    guardarDatos();
                    cerrarModalPosicion();
                    generarDias();
                    generarSecuenciaVisual(); // Actualizar visualización de secuencia
                    actualizarDistribucionDinamica(); // Actualizar resumen de distribución
                    mostrarMensaje(`✅ ${numeroAgregar} agregado después de ${posicionReferencia}`);
                } else {
                    let contadorInserciones = 0;
                    let nuevaSecuencia = [];

                    for (let i = 0; i < secuenciaCompleta.length; i++) {
                        nuevaSecuencia.push(secuenciaCompleta[i]);

                        if (secuenciaCompleta[i] === posicionReferencia) {
                            nuevaSecuencia.push(numeroAgregar);
                            contadorInserciones++;
                        }
                    }

                    if (contadorInserciones === 0) {
                        mostrarMensaje(`❌ ${posicionReferencia} no existe`);
                        return;
                    }

                    secuenciaCompleta = nuevaSecuencia;
                    if (!numerosNuevos.includes(numeroAgregar)) {
                        numerosNuevos.push(numeroAgregar);
                    }
                    guardarDatos();
                    cerrarModalPosicion();
                    generarDias();
                    generarSecuenciaVisual(); // Actualizar visualización de secuencia
                    actualizarDistribucionDinamica(); // Actualizar resumen de distribución
                    mostrarMensaje(`✅ ${numeroAgregar} agregado ${contadorInserciones} veces`);
                }
            }

            function eliminarNumeroModal() {
                const inputVal = document.getElementById('numeroEliminarModal').value;
                const numeroEliminar = parseInt(inputVal);

                if (isNaN(numeroEliminar) || numeroEliminar <= 0) {
                    mostrarMensaje('❌ Número inválido');
                    return;
                }

                // Verificación numérica robusta
                const existe = secuenciaCompleta.some(n => Number(n) === numeroEliminar);
                if (!existe) {
                    mostrarMensaje('❌ El número no está en la secuencia');
                    return;
                }

                if (tipoEliminacion === 'una-vez') {
                    // MODO MARCAR (Tachar)
                    const yaTachado = numerosEliminados.some(n => Number(n) === numeroEliminar);
                    if (!yaTachado) {
                        numerosEliminados.push(numeroEliminar);

                        // Respuesta UI inmediata
                        cerrarModalEliminar();
                        generarDias();
                        generarSecuenciaVisual();
                        actualizarDistribucionDinamica();

                        guardarDatos();
                        mostrarMensaje(`✅ ${numeroEliminar} marcado como eliminado`);
                    } else {
                        mostrarMensaje('⚠️ El número ya estaba marcado');
                        cerrarModalEliminar();
                    }
                } else {
                    // MODO ELIMINAR (Borrado físico)
                    if (confirm(`¿Deseas eliminar permanentemente todas las apariciones de ${numeroEliminar}?`)) {
                        // Calcular ajuste de índice antes de filtrar
                        let offset = 0;
                        for (let i = 0; i < indiceInicioGlobal; i++) {
                            if (Number(secuenciaCompleta[i]) === numeroEliminar) offset++;
                        }

                        // Aplicar cambios a la secuencia
                        secuenciaCompleta = secuenciaCompleta.filter(n => Number(n) !== numeroEliminar);
                        numerosEliminados = numerosEliminados.filter(n => Number(n) !== numeroEliminar);
                        numerosNuevos = numerosNuevos.filter(n => Number(n) !== numeroEliminar);

                        // Ajustar índice global
                        indiceInicioGlobal = Math.max(0, indiceInicioGlobal - offset);

                        // Respuesta UI inmediata
                        cerrarModalEliminar();
                        generarDias();
                        generarSecuenciaVisual();
                        actualizarDistribucionDinamica();

                        guardarDatos();
                        mostrarMensaje(`🗑️ ${numeroEliminar} eliminado permanentemente`);
                    }
                }
            }

            function configurarEventosTeclado() {
                document.getElementById('numeroBuscar').addEventListener('keypress', function (e) {
                    if (e.key === 'Enter') buscarNumero();
                });
                document.getElementById('numeroBuscarLectura').addEventListener('keypress', function (e) {
                    if (e.key === 'Enter') buscarNumeroLectura();
                });
                document.getElementById('numeroInicio').addEventListener('keypress', function (e) {
                    if (e.key === 'Enter') iniciarDesdeNumero();
                });
                document.getElementById('nuevoNumero').addEventListener('keypress', function (e) {
                    if (e.key === 'Enter') agregarNumero();
                });
                document.getElementById('numeroEliminar').addEventListener('keypress', function (e) {
                    if (e.key === 'Enter') eliminarNumero();
                });

                // Agregar eventos para los 5 grupos de resaltado
                for (let i = 1; i <= 20; i++) {
                    document.getElementById('numeroAmarillo' + i).addEventListener('keypress', function (e) {
                        if (e.key === 'Enter') resaltarNumeros();
                    });
                    document.getElementById('numeroAzul' + i).addEventListener('keypress', function (e) {
                        if (e.key === 'Enter') resaltarNumeros();
                    });

                    // CAMBIO AGREGADO: Eventos para cambiar estilo en tiempo real
                    document.getElementById('numeroAmarillo' + i).addEventListener('input', function () {
                        aplicarEstiloCampo(this);
                    });
                    document.getElementById('numeroAzul' + i).addEventListener('input', function () {
                        aplicarEstiloCampo(this);
                    });
                }

                document.getElementById('claveAcceso').addEventListener('keypress', function (e) {
                    if (e.key === 'Enter') verificarClaveYConfigurar();
                });
                document.getElementById('claveAccesoCopia').addEventListener('keypress', function (e) {
                    if (e.key === 'Enter') verificarClaveYCrearCopia();
                });

                const modales = document.querySelectorAll('.modal');
                modales.forEach(modal => {
                    modal.addEventListener('click', function (e) {
                        if (e.target === this) {
                            this.style.display = 'none';
                        }
                    });
                });
            }

            // CAMBIO AGREGADO: Función para aplicar estilo a un campo específico
            function aplicarEstiloCampo(input) {
                if (input.value && !isNaN(parseInt(input.value)) && parseInt(input.value) > 0) {
                    input.style.backgroundColor = '#4876a3';
                    input.style.borderColor = '#adb5bd';
                    input.style.color = '#495057';
                } else {
                    input.style.backgroundColor = '';
                    input.style.borderColor = '';
                    input.style.color = '';
                }
            }

            function exportarAExcel() {
                try {
                    // Crear libro de Excel
                    const workbook = XLSX.utils.book_new();

                    // Obtener datos para exportar
                    const datos = obtenerDatosParaExcel();

                    // HOJA 1: RESUMEN
                    const worksheetResumen = XLSX.utils.json_to_sheet([datos.resumen]);
                    XLSX.utils.book_append_sheet(workbook, worksheetResumen, "Resumen");

                    // HOJA 2: DETALLE POR DÍA
                    const worksheetDias = XLSX.utils.json_to_sheet(datos.dias);
                    XLSX.utils.book_append_sheet(workbook, worksheetDias, "Días Detallados");

                    // Generar nombre del archivo con fecha
                    const fecha = new Date().toISOString().split('T')[0];
                    const nombreArchivo = `Secuencia_${fecha}.xlsx`;

                    // Descargar archivo
                    XLSX.writeFile(workbook, nombreArchivo);

                    mostrarMensaje('✅ Archivo Excel generado correctamente');

                } catch (error) {
                    console.error('Error al exportar a Excel:', error);
                    mostrarMensaje('❌ Error al generar Excel. Verifica la consola.');
                }
            }

            function obtenerDatosParaExcel() {
                const datos = {
                    dias: [],
                    resumen: {}
                };

                // Calcular índice de fin
                let indiceFin = indiceInicioGlobal;
                let fechaActual = new Date(fechaInicio);
                const diffTime = Math.abs(fechaFin - fechaInicio);
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

                // 1. DATOS POR DÍA (HOJA 2)
                fechaActual = new Date(fechaInicio);
                let indiceSecuencia = indiceInicioGlobal;

                for (let i = 0; i < diffDays; i++) {
                    const diaSemana = fechaActual.getDay();
                    const nombreDia = diasSemana[diaSemana];
                    const numerosDia = obtenerNumerosDia(indiceSecuencia, diaSemana);
                    const fechaKey = fechaActual.toISOString().split('T')[0];

                    // Obtener números separados por turno
                    const { turnoManana, turnoTarde } = obtenerNumerosPorTurno(fechaKey, numerosDia);

                    // Crear fila para cada día
                    const filaDia = {
                        'Día': nombreDia,
                        'Fecha': fechaActual.toLocaleDateString('es-ES'),
                        'Número Inicio': numerosDia[0],
                        'Número Fin': numerosDia[numerosDia.length - 1],
                        'Todos los Números': numerosDia.join(', '),
                        'Turno Mañana (Azul)': turnoManana.length > 0 ? turnoManana.join(', ') : 'NINGUNO',
                        'Turno Tarde (Amarillo)': turnoTarde.length > 0 ? turnoTarde.join(', ') : 'NINGUNO'
                    };

                    datos.dias.push(filaDia);
                    indiceSecuencia = (indiceSecuencia + numerosDia.length) % secuenciaCompleta.length;
                    fechaActual.setDate(fechaActual.getDate() + 1);
                }

                // 2. RESUMEN GENERAL (HOJA 1)
                datos.resumen = {
                    'Fecha de Inicio': fechaInicio.toLocaleDateString('es-ES'),
                    'Fecha de Fin': fechaFin.toLocaleDateString('es-ES'),
                    'Número de Inicio': secuenciaCompleta[indiceInicioGlobal],
                    'Número de Fin': obtenerNumeroFinSecuencia(),
                    'Total de Días': diffDays,
                    'Total Números Mostrados': datos.dias.reduce((sum, dia) => sum + dia['Todos los Números'].split(',').length, 0),
                    'Total Turno Mañana': datos.dias.reduce((sum, dia) => sum + (dia['Turno Mañana (Azul)'] !== 'NINGUNO' ? dia['Turno Mañana (Azul)'].split(',').length : 0), 0),
                    'Total Turno Tarde': datos.dias.reduce((sum, dia) => sum + (dia['Turno Tarde (Amarillo)'] !== 'NINGUNO' ? dia['Turno Tarde (Amarillo)'].split(',').length : 0), 0)
                };

                return datos;
            }

            function obtenerNumerosPorTurno(fechaKey, numerosDia) {
                const turnoManana = []; // Azul
                const turnoTarde = [];  // Amarillo

                if (numerosResaltados[fechaKey]) {
                    numerosDia.forEach(numero => {
                        if (numerosResaltados[fechaKey][numero]) {
                            const color = numerosResaltados[fechaKey][numero];
                            if (color === 'azul') {
                                turnoManana.push(numero);
                            } else if (color === 'amarillo') {
                                turnoTarde.push(numero);
                            }
                        }
                    });
                }

                return { turnoManana, turnoTarde };
            }

            function obtenerNumeroFinSecuencia() {
                let indiceFin = indiceInicioGlobal;
                let fechaActual = new Date(fechaInicio);
                const diffTime = Math.abs(fechaFin - fechaInicio);
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

                for (let i = 0; i < diffDays; i++) {
                    const diaSemana = fechaActual.getDay();
                    const cantidadNumeros = numerosPorDia[diaSemana];
                    indiceFin = (indiceFin + cantidadNumeros) % secuenciaCompleta.length;
                    fechaActual.setDate(fechaActual.getDate() + 1);
                }

                // Ajustar para obtener el último número del último día
                const ultimoDiaSemana = fechaFin.getDay();
                const cantidadUltimoDia = numerosPorDia[ultimoDiaSemana];
                const indiceUltimoNumero = (indiceFin - 1 + secuenciaCompleta.length) % secuenciaCompleta.length;

                return secuenciaCompleta[indiceUltimoNumero];
            }

            // FUNCIÓN PARA REGISTRAR EL INTERCAMBIO EN LA PIZARRA
            function registrarIntercambio() {
                const u1 = parseInt(document.getElementById('sw_u1').value);
                const f1 = document.getElementById('sw_f1').value;
                const u2 = parseInt(document.getElementById('sw_u2').value);
                const f2 = document.getElementById('sw_f2').value;

                if (!u1 || !f1 || !u2 || !f2) {
                    alert("⚠️ Por favor, completa las dos unidades y las dos fechas para el intercambio.");
                    return;
                }

                // Validar que las unidades existan en las fechas seleccionadas
                if (!verificarNumeroEnFecha(u1, f1)) {
                    alert(`⚠️ La unidad ${u1} no existe en la fecha ${f1}`);
                    return;
                }
                if (!verificarNumeroEnFecha(u2, f2)) {
                    alert(`⚠️ La unidad ${u2} no existe en la fecha ${f2}`);
                    return;
                }

                // Guardamos el cruce: El que debía salir en F1 ahora es U2, y viceversa
                // Asegurar estructura para múltiples intercambios por fecha
                if (!db_intercambios[f1] || db_intercambios[f1].original) {
                    const old = db_intercambios[f1];
                    db_intercambios[f1] = {};
                    if (old && old.original) db_intercambios[f1][old.original] = old;
                }
                if (!db_intercambios[f2] || db_intercambios[f2].original) {
                    const old = db_intercambios[f2];
                    db_intercambios[f2] = {};
                    if (old && old.original) db_intercambios[f2][old.original] = old;
                }

                // Determinar color para este intercambio de forma variada y rotativa
                let totalRegistros = 0;
                for (const f in db_intercambios) {
                    if (db_intercambios[f] && typeof db_intercambios[f] === 'object') {
                        totalRegistros += Object.keys(db_intercambios[f]).length;
                    }
                }
                // Cada par de intercambio suma 2 registros, así que dividimos por 2 para el índice
                const colorAsignado = COLORES_INTERCAMBIO[Math.floor(totalRegistros / 2) % COLORES_INTERCAMBIO.length];

                db_intercambios[f1][u1] = {
                    original: u1,
                    reemplazo: u2,
                    color: colorAsignado,
                    nota: `Intercambio de la unidad ${u1} de fecha inicial ${f1} por la unidad ${u2} de fecha inicial ${f2}`
                };
                db_intercambios[f2][u2] = {
                    original: u2,
                    reemplazo: u1,
                    color: colorAsignado,
                    nota: `Intercambio de la unidad ${u2} de fecha inicial ${f2} por la unidad ${u1} de fecha inicial ${f1}`
                };

                generarDias();
                guardarDatos(); // Guardar en LocalStorage y Supabase

                // Auditoría del intercambio
                registrarAuditoria('swap', {
                    unidad1: u1, fecha1: f1,
                    unidad2: u2, fecha2: f2
                });

                mostrarMensaje('✅ Intercambio registrado correctamente');
            }

            // FUNCIÓN PARA DESHACER EL INTERCAMBIO (SWAP)
            function deshacerIntercambio() {
                const u1 = parseInt(document.getElementById('sw_u1').value);
                const f1 = document.getElementById('sw_f1').value;
                const u2 = parseInt(document.getElementById('sw_u2').value);
                const f2 = document.getElementById('sw_f2').value;

                if (!u1 || !f1 || !u2 || !f2) {
                    alert("⚠️ Por favor, ingresa las unidades y fechas del intercambio que deseas deshacer.");
                    return;
                }

                // Verificar si el intercambio existe en db_intercambios
                // El formato es db_intercambios[fecha][unidadOriginal]
                let existe = false;

                if (db_intercambios[f1] && db_intercambios[f1][u1] &&
                    db_intercambios[f2] && db_intercambios[f2][u2]) {

                    const swap1 = db_intercambios[f1][u1];
                    const swap2 = db_intercambios[f2][u2];

                    // Verificar que sean complementarios
                    if (swap1.reemplazo === u2 && swap2.reemplazo === u1) {
                        existe = true;
                    }
                }

                if (!existe) {
                    alert("❌ No se encontró un intercambio registrado para esas unidades y fechas.");
                    return;
                }

                if (confirm(`¿Estás seguro de que deseas deshacer el intercambio entre la unidad ${u1} (${f1}) y la unidad ${u2} (${f2})?`)) {
                    // Eliminar los registros de intercambio
                    delete db_intercambios[f1][u1];
                    delete db_intercambios[f2][u2];

                    // Limpiar objetos vacíos si es necesario
                    if (Object.keys(db_intercambios[f1]).length === 0) delete db_intercambios[f1];
                    if (Object.keys(db_intercambios[f2]).length === 0) delete db_intercambios[f2];

                    // Actualizar la interfaz y persistir
                    generarDias();
                    guardarEstadoTotal();

                    // Registrar en auditoría
                    registrarAuditoria('undo_swap', {
                        unidad1: u1, fecha1: f1,
                        unidad2: u2, fecha2: f2
                    });

                    mostrarMensaje('✅ Intercambio deshecho. Las unidades han vuelto a sus lugares y colores originales.');
                }
            }

            // FUNCIÓN PARA CARGAR FECHAS DISPONIBLES AL SELECCIONAR UNIDAD
            function cargarFechasSwap(inputId, selectId) {
                const input = document.getElementById(inputId);
                const select = document.getElementById(selectId);
                const numero = parseInt(input.value);

                const valorAnterior = select.value;
                const defaultText = inputId === 'sw_u1' ? 'Fecha A' : 'Fecha B';
                select.innerHTML = `<option value="">${defaultText}</option>`;

                if (isNaN(numero) || numero <= 0) return;

                // Utilizamos la misma lógica de búsqueda de secuencia
                const resultados = buscarNumeroEnSecuencia(numero);

                if (resultados.length > 0) {
                    resultados.forEach(res => {
                        const y = res.fecha.getFullYear();
                        const m = String(res.fecha.getMonth() + 1).padStart(2, '0');
                        const d = String(res.fecha.getDate()).padStart(2, '0');
                        const fechaStr = `${y}-${m}-${d}`;

                        const fechaD = res.fecha.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });

                        const option = document.createElement('option');
                        option.value = fechaStr;
                        option.textContent = `${fechaD} (${res.dia})`;
                        select.appendChild(option);
                    });

                    if (valorAnterior) {
                        const existe = Array.from(select.options).some(opt => opt.value === valorAnterior);
                        if (existe) select.value = valorAnterior;
                    }
                } else {
                    const option = document.createElement('option');
                    option.value = "";
                    option.textContent = "Sin fechas";
                    select.appendChild(option);
                }
            }




            function verificarNumeroEnFecha(numero, fechaStr) {
                const [y, m, d] = fechaStr.split('-').map(Number);
                const fecha = new Date(y, m - 1, d);

                const diffTime = fecha - fechaInicio;
                const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

                if (diffDays < 0) return false;

                let indiceParaFecha = indiceInicioGlobal;
                let fechaActual = new Date(fechaInicio);

                for (let i = 0; i < diffDays; i++) {
                    const diaSemana = fechaActual.getDay();
                    const cantidadNumeros = numerosPorDia[diaSemana];
                    indiceParaFecha = (indiceParaFecha + cantidadNumeros) % secuenciaCompleta.length;
                    fechaActual.setDate(fechaActual.getDate() + 1);
                }

                const diaSemana = fecha.getDay();
                const numerosDia = obtenerNumerosDia(indiceParaFecha, diaSemana);
                return numerosDia.includes(numero);
            }

            // FUNCIÓN PARA GUARDAR TODO EN SUPABASE
            async function guardarEstadoTotal() {
                // 1. Forzar salida de modo lectura para poder modificar
                if (esModoLectura) {
                    const confirmar = confirm("Estás en modo consulta. ¿Deseas habilitar la edición y guardar los cambios en esta pizarra?");
                    if (confirmar) {
                        esModoLectura = false;
                    } else {
                        return;
                    }
                }

                const btn = document.getElementById('btnGuardarEstado');
                if (btn) {
                    btn.disabled = true;
                    btn.innerHTML = '⌛ Guardando cambios...';
                }

                try {
                    const secIdEl = document.getElementById('secuenciaId');
                    const nomSecEl = document.getElementById('nombreSecuencia');

                    const sId = secIdEl ? secIdEl.value : 'pizarra_actual';
                    const sName = nomSecEl ? nomSecEl.value : 'Pizarra Semanal';

                    if (!sId && secIdEl) {
                        alert("Error: Debes ingresar un ID para guardar.");
                        if (btn) {
                            btn.disabled = false;
                            btn.innerHTML = '💾 Guardar Pizarra';
                        }
                        return;
                    }

                    // 2. RECOLECCIÓN CRÍTICA: Aseguramos que db_intercambios tenga los datos
                    // Si por alguna razón la variable global se vació, la rescatamos del storage
                    if (Object.keys(db_intercambios).length === 0) {
                        const storageData = localStorage.getItem('db_intercambios');
                        if (storageData) {
                            db_intercambios = JSON.parse(storageData);
                        }
                    }

                    // 3. CONSTRUCCIÓN DEL OBJETO
                    const estadoActual = {
                        secuenciaCompleta: secuenciaCompleta,
                        numerosEliminados: numerosEliminados,
                        numerosNuevos: numerosNuevos,
                        numerosResaltados: numerosResaltados,
                        intercambios: db_intercambios || {},
                        db_intercambios: db_intercambios || {},
                        unidades_status: db_unidades_status || {},
                        fechaInicio: fechaInicio ? (fechaInicio.toISOString ? fechaInicio.toISOString().split('T')[0] : fechaInicio) : '',
                        fechaFin: fechaFin ? (fechaFin.toISOString ? fechaFin.toISOString().split('T')[0] : fechaFin) : '',
                        totalDiasMostrar: parseInt(totalDiasMostrar || 7),
                        indiceInicioGlobal: indiceInicioGlobal || 0,
                        numeroInicioValor: secuenciaCompleta[indiceInicioGlobal] || 1,
                        numerosPorDia: numerosPorDia,
                        esCopia: false
                    };

                    // 4. ENVÍO CON UPSERT (Silencioso para auto-guardado)
                    const { error } = await supabaseClient
                        .from('pizarra_datos')
                        .upsert({
                            id: sId,
                            data: JSON.stringify(estadoActual),
                            updated_at: new Date().toISOString()
                        });

                    if (error) throw error;

                    // 5. Sincronizar LocalStorage
                    localStorage.setItem('db_intercambios', JSON.stringify(db_intercambios || {}));
                    localStorage.setItem('db_unidades_status', JSON.stringify(db_unidades_status || {}));

                    // Auditoría silenciosa
                    registrarAuditoria('auto_guardado_pizarra', {
                        secuencia_id: sId
                    });

                    console.log("💾 Pizarra sincronizada silenciosamente");

                } catch (error) {
                    console.error("Error al guardar:", error);
                    alert("❌ Error: " + error.message);
                } finally {
                    if (btn) {
                        btn.disabled = false;
                        btn.innerHTML = '💾 Guardar Pizarra';
                    }
                }
            }

            // FUNCIÓN PARA ACTUALIZAR LOS COLORES DE INTERCAMBIOS ANTIGUOS A LA NUEVA PALETA RADIAL
            function actualizarColoresSwapsViejos() {
                if (!db_intercambios || Object.keys(db_intercambios).length === 0) return;
                const procesados = new Set();
                let colorIndex = 0;
                const fechas = Object.keys(db_intercambios).sort();
                fechas.forEach(f => {
                    const container = db_intercambios[f];
                    if (container && typeof container === 'object') {
                        Object.keys(container).sort().forEach(u => {
                            const key = `${f}|${u}`;
                            if (procesados.has(key)) return;

                            const swap = container[u];
                            const unidadOriginal = parseInt(u);
                            const unidadReemplazo = swap.reemplazo;

                            // Buscar a su pareja en toda la estructura
                            let partnerKey = null;
                            for (const fP in db_intercambios) {
                                if (db_intercambios[fP][unidadReemplazo] &&
                                    db_intercambios[fP][unidadReemplazo].reemplazo === unidadOriginal) {
                                    partnerKey = `${fP}|${unidadReemplazo}`;
                                    if (!procesados.has(partnerKey)) break;
                                    else partnerKey = null;
                                }
                            }

                            const colorAsignado = COLORES_INTERCAMBIO[colorIndex % COLORES_INTERCAMBIO.length];
                            swap.color = colorAsignado;
                            if (partnerKey) {
                                const [fP, uP] = partnerKey.split('|');
                                db_intercambios[fP][uP].color = colorAsignado;
                                procesados.add(partnerKey);
                            }
                            procesados.add(key);
                            colorIndex++;
                        });
                    }
                });
            }

            // FUNCIÓN PARA CARGAR AL ABRIR LA PÁGINA
            async function cargarEstadoTotal() {
                try {
                    // Buscar SOLO pizarras reales (formato YYYYMMDD-YYYYMMDD)
                    const { data: allData, error } = await supabaseClient
                        .from('pizarra_datos')
                        .select('*')
                        .not('id', 'in', '(pizarra_activa,pizarra_actual,config_mantenimiento,global_unidades_status,mantenimiento_v1,config_actual)')
                        .order('updated_at', { ascending: false });

                    // Filtrar solo registros con formato de fecha válido
                    const validRecords = (allData || []).filter(r => /^\d{8}-\d{8}$/.test(r.id));
                    const data = validRecords.length > 0 ? validRecords[0] : null;

                    if (!error && data && data.data) {
                        const d = typeof data.data === 'string' ? JSON.parse(data.data) : data.data;

                        db_intercambios = d.intercambios || d.db_intercambios || {};
                        numerosResaltados = d.resaltados || d.numerosResaltados || {};
                        numerosEliminados = d.eliminados || d.numerosEliminados || [];
                        db_unidades_status = d.unidades_status || {};

                        // Migrar colores de intercambios antiguos a la nueva paleta radial
                        actualizarColoresSwapsViejos();

                        localStorage.setItem('db_unidades_status', JSON.stringify(db_unidades_status));

                        // Cargar datos de consulta (respaldo) para que siempre estén disponibles
                        db_intercambios_consulta = { ...db_intercambios };
                        numerosResaltados_consulta = { ...numerosResaltados };
                        localStorage.setItem('db_intercambios_consulta', JSON.stringify(db_intercambios_consulta));
                        localStorage.setItem('numerosResaltados_consulta', JSON.stringify(numerosResaltados_consulta));

                        // Cargar otros datos si existen
                        if (d.secuenciaCompleta) secuenciaCompleta = d.secuenciaCompleta;
                        if (d.numerosNuevos) numerosNuevos = d.numerosNuevos;
                        if (d.indiceInicioGlobal) indiceInicioGlobal = d.indiceInicioGlobal;
                        if (d.totalDiasMostrar) totalDiasMostrar = d.totalDiasMostrar;
                        if (d.numerosPorDia && Array.isArray(d.numerosPorDia) && d.numerosPorDia.length === 7) {
                            for (let i = 0; i < 7; i++) {
                                numerosPorDia[i] = d.numerosPorDia[i];
                            }
                            localStorage.setItem('numerosPorDia', JSON.stringify(numerosPorDia));
                        }

                        console.log("✅ Última pizarra cargada automáticamente desde Supabase");

                        // Si hay fechas guardadas, actualizar los campos
                        if (d.fechaInicio) {
                            document.getElementById('fechaInicio').value = d.fechaInicio;
                            const [y, m, d_val] = d.fechaInicio.split('-').map(Number);
                            fechaInicio = new Date(y, m - 1, d_val);
                        }
                        if (d.fechaFin) {
                            document.getElementById('fechaFin').value = d.fechaFin;
                            const [y2, m2, d2_val] = d.fechaFin.split('-').map(Number);
                            fechaFin = new Date(y2, m2 - 1, d2_val);
                        }

                        const numeroInicioInput = document.getElementById('numeroInicio');
                        if (numeroInicioInput) {
                            numeroInicioInput.value = d.numeroInicioValor || d.numeroInicio || d.secuenciaCompleta?.[d.indiceInicioGlobal] || '';
                        }

                        const diasSelect = document.getElementById('diasMostrar');
                        if (diasSelect && totalDiasMostrar) {
                            if ([7, 14, 21, 28].includes(totalDiasMostrar)) {
                                diasSelect.value = totalDiasMostrar.toString();
                            } else {
                                diasSelect.value = 'custom';
                            }
                        }

                        // Regenerar la vista
                        generarDias();
                        if (typeof generarSecuenciaVisual === 'function') generarSecuenciaVisual();
                        mostrarMensaje('✅ Última pizarra cargada automáticamente');
                    }
                } catch (error) {
                    console.error("Error cargando última pizarra desde Supabase:", error);
                }
            }

            // ============================================
            // FUNCIÓN PRINCIPAL CORREGIDA
            // ============================================


            // ============================================
            // FUNCIÓN PARA CONSULTAR SUPABASE CORRECTAMENTE
            // ============================================
            async function consultarPizarraDatos(fechaInicio, fechaFin) {
                try {
                    console.log("Iniciando consulta a Supabase...");

                    // Si no hay fechas, usar valores por defecto
                    if (!fechaInicio) {
                        const fechaDefault = new Date();
                        fechaDefault.setDate(fechaDefault.getDate() - 7); // Últimos 7 días
                        fechaInicio = fechaDefault.toISOString().split('T')[0];
                    }

                    if (!fechaFin) {
                        const fechaDefault = new Date();
                        fechaFin = fechaDefault.toISOString().split('T')[0];
                    }

                    const fechaInicioObj = new Date(fechaInicio);
                    const fechaFinObj = new Date(fechaFin);

                    // Generar el ID en el formato esperado
                    const idConsulta = `${fechaInicio.replace(/-/g, '')}-${fechaFin.replace(/-/g, '')}`;

                    console.log("Consultando tabla pizarra_datos con ID:", idConsulta);

                    // CONSULTA DIRECTA por ID usando supabaseClient
                    const { data, error } = await supabaseClient
                        .from('pizarra_datos')
                        .select('*')
                        .eq('id', idConsulta)
                        .order('updated_at', { ascending: false });

                    if (error) {
                        console.error("Error de Supabase:", error);
                        throw error;
                    }

                    console.log("Registros recibidos:", data ? data.length : 0);

                    if (!data || data.length === 0) {
                        return data || [];
                    }
                    return data;


                } catch (error) {
                    console.error("Error en consultarPizarraDatos:", error);
                    throw error;
                }
            }

            // ============================================
            // FUNCIÓN PARA MOSTRAR RESULTADOS
            // ============================================
            function consultarSecuenciaHTML() {
                // Si hay datos de consulta, mostrarlos. Si no, intentar cargar de Supabase.
                if (Object.keys(db_intercambios_consulta).length > 0 || Object.keys(numerosResaltados_consulta).length > 0) {
                    mostrarIntercambios();
                    mostrarMensaje("🔍 Mostrando intercambios registrados en la última pizarra.");
                } else {
                    cargarEstadoTotal().then(() => {
                        mostrarIntercambios();
                    });
                }
            }

            function mostrarResultadosSupabase(datos) {
                if (!datos || datos.length === 0) {
                    mostrarMensaje("ℹ️ No se encontraron registros");
                    return;
                }

                let html = `
        <div class="resultado-consulta">
            <h3>📊 Resultados de Consulta</h3>
            <p><strong>Total registros encontrados:</strong> ${datos.length}</p>
            <div style="max-height: 400px; overflow-y: auto; margin: 15px 0; border: 1px solid #ddd; padding: 15px; border-radius: 8px;">
    `;

                datos.forEach((item, index) => {
                    // Extraer información útil del campo data
                    let infoData = "Sin información";
                    if (item.data) {
                        try {
                            const dataObj = JSON.parse(item.data);
                            const info = [];
                            if (dataObj.fechaInicio) info.push(`📅 ${dataObj.fechaInicio}`);
                            if (dataObj.intercambios && Object.keys(dataObj.intercambios).length > 0) {
                                info.push(`🔄 ${Object.keys(dataObj.intercambios).length} intercambios`);
                            }
                            if (dataObj.eliminados && dataObj.eliminados.length > 0) {
                                info.push(`🗑️ ${dataObj.eliminados.length} eliminados`);
                            }
                            if (dataObj.secuenciaCompleta && Array.isArray(dataObj.secuenciaCompleta)) {
                                info.push(`📊 ${dataObj.secuenciaCompleta.length} números`);
                            }
                            infoData = info.join(' | ') || "Datos sin estructura reconocida";
                        } catch (e) {
                            infoData = "Error al leer datos";
                        }
                    }

                    html += `
            <div style="background: ${index % 2 === 0 ? '#f8f9fa' : 'white'}; padding: 12px; margin: 8px 0; border-radius: 6px; border: 1px solid #e0e0e0;">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <strong>Registro #${index + 1}</strong>
                    <small style="color: #666;">ID: ${item.id?.substring(0, 8) || 'N/A'}...</small>
                </div>
                <div style="margin: 8px 0; font-size: 0.9em;">
                    <div>🕐 <strong>Actualizado:</strong> ${item.updated_at ? new Date(item.updated_at).toLocaleString('es-ES') : 'No disponible'}</div>
                    <div>📦 <strong>Contenido:</strong> ${infoData}</div>
                </div>
                <div style="margin-top: 10px;">
                    <button class="btn-primary" onclick="cargarEstadoDesdeSupabase('${item.id}')" style="margin-right: 10px;">Cargar</button>
                </div>
                    <button onclick="verDetalleRegistro(${JSON.stringify(item).replace(/"/g, '&quot;')})" 
                            style="background: #4CAF50; color: white; border: none; padding: 6px 12px; border-radius: 4px; font-size: 0.85em; cursor: pointer; margin-right: 8px;">
                        👁️ Ver Detalles
                    </button>
                    <button onclick="cargarConfiguracion('${item.id}')" 
                            style="background: #2196F3; color: white; border: none; padding: 6px 12px; border-radius: 4px; font-size: 0.85em; cursor: pointer;">
                        🔄 Cargar
                    </button>
                </div>
            </div>
        `;
                });

                html += `</div></div>`;

                // Mostrar en modal
                mostrarModalConsulta(html);
            }

            // ============================================
            // FUNCIÓN PARA MOSTRAR MODAL
            // ============================================
            function mostrarModalConsulta(contenidoHTML) {
                // Buscar modal existente o crear uno nuevo
                let modal = document.getElementById('modalConsultaResultados');

                if (!modal) {
                    modal = document.createElement('div');
                    modal.id = 'modalConsultaResultados';
                    modal.className = 'modal no-print';
                    modal.innerHTML = `
            <div class="modal-content" style="max-width: 700px;">
                <h3>📊 Resultados de Consulta</h3>
                <div id="contenidoConsultaResultados"></div>
                <div class="modal-buttons">
                    <button onclick="cerrarModalConsulta()" class="btn-secondary">Cerrar</button>
                    <button onclick="exportarResultados()" class="btn-success">📥 Exportar</button>
                </div>
            </div>
        `;
                    document.body.appendChild(modal);
                }

                // Actualizar contenido
                const contenido = document.getElementById('contenidoConsultaResultados');
                if (contenido) {
                    contenido.innerHTML = contenidoHTML;
                }

                // Mostrar modal
                modal.style.display = 'flex';
            }

            // ============================================
            // FUNCIONES AUXILIARES
            // ============================================


            // --- Funciones para el Modal de Intercambios en forma de tabla ---
            // --- Funciones para el Modal de Intercambios en forma de tabla ---
            function obtenerFechaInicialDeUnidad(unidad) {
                if (!fechaInicio || !fechaFin || !secuenciaCompleta || secuenciaCompleta.length === 0) return 'N/A';

                try {
                    let fechaActual = new Date(fechaInicio);
                    fechaActual.setHours(12, 0, 0, 0);

                    const diferenciaTiempo = fechaFin.getTime() - fechaInicio.getTime();
                    const diasTotales = Math.floor(diferenciaTiempo / (1000 * 3600 * 24)) + 1;
                    let indiceSecuencia = indiceInicioGlobal;

                    for (let i = 0; i < diasTotales; i++) {
                        const diaSemana = fechaActual.getDay();
                        const numerosDia = obtenerNumerosDia(indiceSecuencia, diaSemana);

                        const u = parseInt(unidad);
                        if (numerosDia.includes(u)) {
                            return fechaActual.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
                        }

                        indiceSecuencia = (indiceSecuencia + numerosDia.length) % secuenciaCompleta.length;
                        fechaActual.setDate(fechaActual.getDate() + 1);
                    }
                } catch (e) {
                    console.error("Error en obtenerFechaInicialDeUnidad:", e);
                }
                return 'N/A';
            }

            function mostrarIntercambios() {
                const tbody = document.getElementById('cuerpoTablaIntercambios');
                const modal = document.getElementById('modalIntercambios');

                if (!tbody || !modal) {
                    alert("Error: El sistema de intercambios no está listo.");
                    return;
                }

                tbody.innerHTML = '';

                // Usar datos de consulta si los actuales están vacíos (modo consulta)
                let sourceSwaps = (Object.keys(db_intercambios).length > 0) ? db_intercambios : (db_intercambios_consulta || {});

                if (!sourceSwaps || Object.keys(sourceSwaps).length === 0) {
                    const localData = localStorage.getItem('db_intercambios_consulta');
                    if (localData) {
                        try { sourceSwaps = JSON.parse(localData); } catch (e) { }
                    }
                }

                console.log("📊 Datos de intercambios a mostrar:", sourceSwaps);

                if (!sourceSwaps || Object.keys(sourceSwaps).length === 0) {
                    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:20px;">No se registraron cambios en esta pizarra.</td></tr>';
                    modal.style.display = 'flex';
                    modal.style.justifyContent = 'center';
                    return;
                }

                const listaEventos = [];
                const procesados = new Set();
                let fechas = Object.keys(sourceSwaps).sort();

                // Filtrar fechas para asegurar que solo se muestren las de la pizarra actual
                if (typeof fechaInicio !== 'undefined' && typeof fechaFin !== 'undefined' && fechaInicio && fechaFin) {
                    const fInicio = new Date(fechaInicio);
                    fInicio.setHours(0, 0, 0, 0);
                    const fFin = new Date(fechaFin);
                    fFin.setHours(23, 59, 59, 999);

                    fechas = fechas.filter(f => {
                        const [y, m, d] = f.split('-');
                        const fCur = new Date(y, parseInt(m) - 1, d);
                        return fCur >= fInicio && fCur <= fFin;
                    });
                }

                if (fechas.length === 0) {
                    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:20px;">No se registraron cambios en esta pizarra.</td></tr>';
                    modal.style.display = 'flex';
                    modal.style.justifyContent = 'center';
                    return;
                }

                fechas.forEach(f => {
                    const items = sourceSwaps[f];
                    if (!items || typeof items !== 'object') return;

                    Object.keys(items).sort().forEach(u => {
                        if (u === 'original' || u === 'reemplazo') return;
                        const key = `${f}|${u}`;
                        if (procesados.has(key)) return;

                        const info = items[u];
                        const u1 = parseInt(info.original);
                        const u2 = parseInt(info.reemplazo);
                        const color = info.color;

                        // Buscar pareja en todas las fechas
                        let pareja = null;
                        let fechaPareja = null;

                        for (const fP of fechas) {
                            const itemsP = sourceSwaps[fP];
                            if (itemsP && itemsP[u2] &&
                                parseInt(itemsP[u2].reemplazo) === u1 &&
                                itemsP[u2].color === color) {

                                const pKey = `${fP}|${u2}`;
                                if (!procesados.has(pKey)) {
                                    pareja = itemsP[u2];
                                    fechaPareja = fP;
                                    procesados.add(pKey);
                                    break;
                                }
                            }
                        }

                        procesados.add(key);

                        // Crear el evento de intercambio
                        // Siempre ponemos la fecha más temprana en A para consistencia
                        let ev;
                        if (fechaPareja && fechaPareja < f) {
                            ev = { uA: u2, fA: fechaPareja, uB: u1, fB: f, maxFecha: f };
                        } else {
                            ev = { uA: u1, fA: f, uB: u2, fB: fechaPareja || f, maxFecha: (fechaPareja && fechaPareja > f) ? fechaPareja : f };
                        }
                        listaEventos.push(ev);
                    });
                });

                // Ordenar por actividad más reciente (fecha descendente)
                listaEventos.sort((a, b) => b.maxFecha.localeCompare(a.maxFecha));

                if (listaEventos.length === 0) {
                    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:20px;">No se encontraron intercambios registrados.</td></tr>';
                } else {
                    listaEventos.forEach(ev => {
                        const tr = document.createElement('tr');

                        const fmt = (f) => {
                            try {
                                const [y, m, d] = f.split('-').map(Number);
                                return new Date(y, m - 1, d).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
                            } catch (e) { return f; }
                        };

                        const fAStr = fmt(ev.fA);
                        const fBStr = fmt(ev.fB);

                        // uB reemplaza a u1 en fA, uA reemplaza a u2 en fB
                        const intercambioHtml = `
                            <div class="fecha-badge" style="display:block; margin-bottom:4px; font-size:13px;"><strong>${ev.uB}</strong> ➡️ ${fAStr}</div>
                            ${ev.fA !== ev.fB || ev.uA !== ev.uB ? `<div class="fecha-badge" style="display:block; margin-bottom:4px; font-size:13px;"><strong>${ev.uA}</strong> ➡️ ${fBStr}</div>` : ''}
                        `;

                        tr.innerHTML = `
                            <td><strong>${ev.uA}</strong></td>
                            <td style="color:#666;">${fAStr}</td>
                            <td><strong>${ev.uB}</strong></td>
                            <td style="color:#666;">${fBStr}</td>
                            <td class="fechas-cambio">${intercambioHtml}</td>
                            <td>
                                <div style="display:flex; gap:5px; justify-content:center;">
                                    <button onclick="ubicarUnidadEnPizarra(${ev.uB}, '${ev.fA}')" class="btn-info" style="padding:5px 8px; font-size:11px; width:auto; height:auto;" title="Ubicar Unidad B en Fecha A">📍 Ubicar</button>
                                    <button onclick="eliminarIntercambioDeTabla(${ev.uA}, '${ev.fA}', ${ev.uB}, '${ev.fB}')" class="btn-danger" style="padding:5px 8px; font-size:11px; width:auto; height:auto;" title="Eliminar este cambio">🗑️ Eliminar</button>
                                </div>
                            </td>
                        `;
                        tbody.appendChild(tr);
                    });
                }

                console.log("🚀 Mostrando modal...");
                modal.style.display = 'flex';
                modal.style.justifyContent = 'center';
                modal.style.zIndex = '9999';
            }

            function eliminarIntercambioDeTabla(uA, fA, uB, fB) {
                if (!confirm(`¿Estás seguro de que deseas eliminar el intercambio entre la unidad ${uA} y la unidad ${uB}?`)) {
                    return;
                }

                // Eliminar de db_intercambios
                if (db_intercambios[fA] && db_intercambios[fA][uA]) {
                    delete db_intercambios[fA][uA];
                    if (Object.keys(db_intercambios[fA]).length === 0) delete db_intercambios[fA];
                }
                if (db_intercambios[fB] && db_intercambios[fB][uB]) {
                    delete db_intercambios[fB][uB];
                    if (Object.keys(db_intercambios[fB]).length === 0) delete db_intercambios[fB];
                }

                // Guardar y regenerar
                generarDias();
                guardarDatos();
                mostrarIntercambios(); // Refrescar modal
                mostrarMensaje('✅ Cambio eliminado correctamente');

                registrarAuditoria('eliminar_swap_individual', { uA, fA, uB, fB });
            }

            function ubicarUnidadEnPizarra(unidad, fecha) {
                cerrarModalIntercambios();

                const diaId = 'dia-' + fecha;
                const diaElement = document.getElementById(diaId);

                if (diaElement) {
                    diaElement.scrollIntoView({ behavior: 'smooth', block: 'center' });

                    // Resaltar el número específico dentro de ese día
                    const numElement = diaElement.querySelector(`.numero[data-num="${unidad}"]`);
                    if (numElement) {
                        // Quitar resaltados previos de búsqueda
                        document.querySelectorAll('.numero-encontrado').forEach(el => el.classList.remove('numero-encontrado'));

                        numElement.classList.add('numero-encontrado');
                        setTimeout(() => {
                            numElement.classList.add('numero-encontrado'); // Asegurar animación
                        }, 100);
                    } else {
                        mostrarMensaje(`📍 Unidad ${unidad} ubicada en el día ${fecha}`);
                    }
                } else {
                    mostrarMensaje(`⚠️ No se encontró la fecha ${fecha} en la pizarra actual`);
                }
            }

            function cerrarModalIntercambios() {
                const modal = document.getElementById('modalIntercambios');
                if (modal) modal.style.display = 'none';
            }

            window.mostrarIntercambios = mostrarIntercambios;
            window.cerrarModalIntercambios = cerrarModalIntercambios;



            function cerrarModalConsulta() {
                const modal = document.getElementById('modalConsultaResultados');
                if (modal) {
                    modal.style.display = 'none';
                }
            }

            function verDetalleRegistro(registro) {
                console.log("Detalles del registro:", registro);

                const modal = document.createElement('div');
                modal.className = 'modal no-print';
                modal.style.display = 'flex';
                modal.innerHTML = `
        <div class="modal-content" style="max-width: 800px; max-height: 90vh;">
            <h3>📋 Detalles del Registro</h3>
            <div style="margin-bottom: 15px;">
                <p><strong>ID:</strong> ${registro.id}</p>
                <p><strong>Actualizado:</strong> ${registro.updated_at ? new Date(registro.updated_at).toLocaleString() : 'N/A'}</p>
            </div>
            <div style="background: #f5f5f5; padding: 15px; border-radius: 6px; max-height: 60vh; overflow-y: auto;">
                <h4>Contenido de "data":</h4>
                <pre style="background: white; padding: 10px; border-radius: 4px; font-size: 12px;">${JSON.stringify(registro.data, null, 2)}</pre>
            </div>
            <div class="modal-buttons" style="margin-top: 15px;">
                <button onclick="copiarAlPortapapeles('${JSON.stringify(registro.data, null, 2).replace(/'/g, "\\'")}')" class="btn-primary">📋 Copiar JSON</button>
                <button onclick="this.closest('.modal').remove()" class="btn-secondary">Cerrar</button>
            </div>
        </div>
    `;
                document.body.appendChild(modal);
            }

            async function cargarConfiguracion(id) {
                try {
                    mostrarMensaje("🔄 Cargando configuración...");

                    const { data, error } = await supabaseClient
                        .from('pizarra_datos')
                        .select('data')
                        .eq('id', id)
                        .single();

                    if (error) throw error;

                    if (data && data.data) {
                        // Cargar la configuración
                        aplicarConfiguracion(data.data);
                        cerrarModalConsulta();
                        mostrarMensaje("✅ Configuración cargada correctamente");
                    }

                } catch (error) {
                    console.error("Error cargando configuración:", error);
                    mostrarMensaje("❌ Error al cargar configuración");
                }
            }

            function aplicarConfiguracion(config) {
                // Implementar según lo que necesites cargar
                console.log("Aplicando configuración:", config);
                // Aquí iría el código para cargar la configuración en tu aplicación
            }

            function copiarAlPortapapeles(texto) {
                navigator.clipboard.writeText(texto)
                    .then(() => mostrarMensaje("✅ Copiado al portapapeles"))
                    .catch(err => mostrarMensaje("❌ Error al copiar"));
            }

            function exportarResultados() {
                mostrarMensaje("📥 Función de exportación en desarrollo");
            }

            // Inicializar
            document.addEventListener('DOMContentLoaded', function () {
                // Verificar primero si es una copia
                if (verificarSiEsCopia()) {
                    esModoLectura = true;
                    configurarModoLectura();
                } else {
                    inicializarFechas();
                }
                configurarEventosTeclado();

                // Establecer la fecha actual como valor predeterminado para todos los calendarios de resaltado (1..20)
                const hoy = new Date();
                for (let i = 1; i <= 20; i++) {
                    const el = document.getElementById('fechaResaltar' + i);
                    if (el) el.value = formatDateForInput(hoy);
                }

                // Generar la visualización de secuencia inicial
                generarSecuenciaVisual();

                // CAMBIO AGREGADO: Aplicar estilo inicial a campos con números
                aplicarEstiloCamposInicial();

                // Cargar intercambios al iniciar
                cargarEstadoTotal();

                // ============================================
                // AGREGAR BOTÓN DE GUARDAR MANUAL DESPUÉS DE 500ms
                // ============================================
                // setTimeout(agregarBotonGuardarManual, 500);
            });

            // ============================================
            // FUNCIÓN PARA GUARDAR MANUALMENTE EN SUPABASE
            // ============================================
            async function guardarEnSupabase() {
                try {
                    mostrarMensaje("💾 Guardando en Supabase...");

                    // Crear objeto con todos los datos actuales
                    const configuracionCompleta = {
                        fechaInicio: document.getElementById('fechaInicio').value,
                        numeroInicio: document.getElementById('numeroInicio').value,
                        intercambios: db_intercambios,
                        resaltados: numerosResaltados,
                        eliminados: numerosEliminados,
                        secuenciaCompleta: secuenciaCompleta,
                        numerosNuevos: numerosNuevos,
                        indiceInicioGlobal: indiceInicioGlobal,
                        configuracionActual: {
                            fechaInicio: fechaInicio ? fechaInicio.toISOString() : null,
                            fechaFin: fechaFin ? fechaFin.toISOString() : null,
                            totalDiasMostrar: totalDiasMostrar
                        },
                        metadata: {
                            guardadoManual: true,
                            fechaGuardado: new Date().toISOString(),
                            totalNumeros: secuenciaCompleta.length,
                            estadisticas: {
                                eliminados: numerosEliminados.length,
                                nuevos: numerosNuevos.length,
                                resaltados: Object.keys(numerosResaltados).length,
                                intercambios: Object.keys(db_intercambios).length
                            }
                        }
                    };

                    // Guardar en Supabase
                    const { error } = await supabaseClient
                        .from('pizarra_datos')
                        .upsert([{
                            id: 'config_actual',
                            data: configuracionCompleta,
                            updated_at: new Date().toISOString()
                        }]);

                    if (error) {
                        console.error("Error guardando en Supabase:", error);
                        mostrarMensaje('⚠️ Error al guardar Pizarra: ' + error.message);
                    } else {
                        console.log("✅ Datos guardados manualmente en Supabase");
                        mostrarMensaje('✅ Datos guardados manualmente en Supabase');
                    }

                } catch (error) {
                    console.error("Error en guardarEnSupabase:", error);
                    mostrarMensaje('❌ Error al guardar: ' + error.message);
                }
            }

            // ============================================
            // AGREGAR BOTÓN PARA GUARDAR MANUALMENTE
            // ============================================




            async function guardarSecuenciaEnSupabase() {
                try {
                    // 1. Verificación de seguridad (Evita el error de 'null' al abrir)
                    const inputFechaInicio = document.getElementById('fechaInicio');
                    const inputFechaFin = document.getElementById('fechaFin');

                    if (!inputFechaInicio || !inputFechaFin) {
                        console.warn("⚠️ Esperando a que la interfaz cargue...");
                        return;
                    }

                    if (typeof secuenciaCompleta === 'undefined') {
                        mostrarMensaje('❌ Error: secuenciaCompleta no definida.');
                        return;
                    }

                    const fechaInicioUI = inputFechaInicio.value;
                    const fechaFinUI = inputFechaFin.value;

                    if (!fechaInicioUI || !fechaFinUI) {
                        mostrarMensaje('⚠️ Falta seleccionar fechas en la UI.');
                        return;
                    }

                    // 2. Generar el ID
                    const idGenerado = `${fechaInicioUI.replace(/-/g, '')}-${fechaFinUI.replace(/-/g, '')}`;

                    // 3. OBTENER Y FORZAR DATOS DE INTERCAMBIOS
                    // Obtenemos la base de los datos
                    let datosCompartir = _getDatosCopia();

                    // --- AQUÍ ESTÁ EL TRUCO PARA QUE NO QUEDE VACÍO ---
                    // Leemos directamente del localStorage lo que acabas de cambiar (el 9 por el 89)
                    const storageSwaps = localStorage.getItem('db_intercambios');
                    const intercambiosReales = storageSwaps ? JSON.parse(storageSwaps) : db_intercambios;

                    // Forzamos que entren en el objeto
                    datosCompartir.intercambios = intercambiosReales;
                    datosCompartir.db_intercambios = intercambiosReales;

                    const storageStatus = localStorage.getItem('db_unidades_status');
                    datosCompartir.unidades_status = storageStatus ? JSON.parse(storageStatus) : db_unidades_status;
                    datosCompartir.fechaInicio = fechaInicioUI;
                    datosCompartir.fechaFin = fechaFinUI;
                    // ✅ Guardar configuración de unidades por día
                    datosCompartir.numerosPorDia = numerosPorDia;

                    const datosAguardar = {
                        id: idGenerado,
                        data: JSON.stringify(datosCompartir), // Aquí ya van los intercambios
                        updated_at: new Date().toISOString()
                    };

                    // 4. CONDICIONAL: ¿EXISTE EL ID?
                    const { data: existente } = await supabaseClient
                        .from('pizarra_datos')
                        .select('id')
                        .eq('id', idGenerado)
                        .maybeSingle();

                    let resultado;

                    if (existente) {
                        // INSTRUCCIÓN UPDATE (Si ya existe la fecha)
                        console.log("📝 Actualizando registro existente con intercambios...");
                        resultado = await supabaseClient
                            .from('pizarra_datos')
                            .update({
                                data: datosAguardar.data,
                                updated_at: datosAguardar.updated_at
                            })
                            .eq('id', idGenerado);
                    } else {
                        // INSTRUCCIÓN INSERT (Si es nuevo)
                        console.log("🆕 Creando nuevo registro...");
                        resultado = await supabaseClient
                            .from('pizarra_datos')
                            .insert([datosAguardar]);
                    }

                    if (resultado.error) throw resultado.error;

                    console.log("✅ Guardado con éxito. JSON enviado:", datosCompartir);
                    mostrarMensaje('✅ Pizarra y Cambios actualizados en Supabase');

                } catch (error) {
                    console.error("Error en guardarSecuenciaEnSupabase:", error);
                    mostrarMensaje('❌ Error: ' + error.message);
                }
            }



            async function cargarEstadoDesdeSupabase(recordId) {
                mostrarMensaje('Cargando estado desde Supabase...');
                try {
                    const { data: records, error } = await supabaseClient
                        .from('pizarra_datos')
                        .select('data') // Solo necesitamos el campo 'data'
                        .eq('id', recordId)
                        .single(); // Esperamos solo un registro

                    if (error) {
                        console.error("Error al cargar desde Supabase:", error);
                        mostrarMensaje('⚠️ Error al cargar: ' + error.message);
                        return;
                    }

                    if (!records) {
                        mostrarMensaje('ℹ️ No se encontró el registro con ID: ' + recordId);
                        return;
                    }

                    // Parsear la cadena JSON a un objeto JavaScript
                    const estadoPizarra = JSON.parse(records.data);

                    // Codificar el estado en base64 para la URL
                    const datosCodificados = btoa(JSON.stringify(estadoPizarra));

                    // Generar URL amigable
                    const urlBase = window.location.origin + window.location.pathname;
                    const urlCargar = `${urlBase}?vista=${datosCodificados}`;

                    // Abrir URL en una nueva ventana/pestaña
                    window.open(urlCargar, '_blank');

                    mostrarMensaje('✅ Estado cargado en nueva ventana!');

                } catch (error) {
                    console.error("Error en cargarEstadoDesdeSupabase:", error);
                    mostrarMensaje('❌ Error al cargar el estado: ' + error.message);
                }
            }

            document.addEventListener('DOMContentLoaded', () => {
                const btnGuardarSupabase = document.getElementById('btnGuardarSecuenciaSupabase');
                if (btnGuardarSupabase) {
                    btnGuardarSupabase.addEventListener('click', guardarSecuenciaEnSupabase);
                }
            });
            // La función guardarEstadoTotal se mantiene únicamente en su versión principal (línea 4263)
            // para evitar conflictos y redundancias.


            async function guardarEstadoEnSupabase() {
                try {
                    const fInicioRaw = document.getElementById('fechaInicio').value;
                    const fFinRaw = document.getElementById('fechaFin').value;

                    if (!fInicioRaw || !fFinRaw) {
                        mostrarMensaje('⚠️ Selecciona las fechas primero');
                        return;
                    }

                    // 1. Generar el ID basado en fechas (Ej: 20260303-20260316)
                    const idCustom = `${fInicioRaw.replace(/-/g, '')}-${fFinRaw.replace(/-/g, '')}`;

                    // 2. Calcular total de días
                    const d1 = new Date(fInicioRaw + "T00:00:00");
                    const d2 = new Date(fFinRaw + "T00:00:00");
                    const totalDias = Math.ceil(Math.abs(d2 - d1) / (1000 * 60 * 60 * 24)) + 1;

                    // 3. OBTENER VALORES REALES Y ROTAR LA SECUENCIA
                    const numeroInicioValor = secuenciaCompleta[indiceInicioGlobal];
                    const numeroFinValor = obtenerNumeroFinSecuencia();

                    // --- NUEVA LÓGICA DE ROTACIÓN ---
                    // Creamos la secuencia que empieza desde el bus actual (indiceInicioGlobal)
                    const secuenciaRotada = [
                        ...secuenciaCompleta.slice(indiceInicioGlobal),
                        ...secuenciaCompleta.slice(0, indiceInicioGlobal)
                    ];
                    // --------------------------------

                    // 4. Construir el objeto con la secuencia ya rotada
                    const estadoPizarra = {
                        // Guardamos la secuencia rotada, no la maestra
                        secuenciaCompleta: secuenciaRotada,
                        numerosEliminados: Array.from(numerosEliminados),
                        numerosNuevos: numerosNuevos,
                        numerosResaltados: numerosResaltados,
                        fechaInicio: fInicioRaw,
                        fechaFin: fFinRaw,
                        totalDiasMostrar: totalDias,
                        // IMPORTANTE: Al estar rotada, el nuevo índice de inicio para esta copia es 0
                        indiceInicioGlobal: 0,
                        numeroInicioValor: numeroInicioValor,
                        numeroFinValor: numeroFinValor,
                        intercambios: db_intercambios || {},
                        // ✅ Guardar configuración de unidades por día y status de unidades
                        numerosPorDia: numerosPorDia,
                        unidades_status: db_unidades_status || {},
                        esCopia: true
                    };

                    const dataJson = JSON.stringify(estadoPizarra);

                    // 5. Guardar en Supabase
                    const { data, error } = await supabaseClient
                        .from('pizarra_datos')
                        .upsert([{
                            id: idCustom,
                            data: dataJson
                        }])
                        .select();

                    if (error) throw error;

                    mostrarMensaje(`✅ Guardado: ${idCustom} (${numeroInicioValor} al ${numeroFinValor})`);

                } catch (error) {
                    console.error("Error al guardar:", error);
                    mostrarMensaje2('❌ Error: ' + error.message);
                }
            }
            // Función auxiliar para mostrar notificaciones usando tus estilos (.mensaje-flotante)
            function mostrarMensaje(texto) {
                const mensaje = document.createElement('div');
                mensaje.className = 'mensaje-flotante mostrar';
                mensaje.textContent = texto;
                document.body.appendChild(mensaje);

                // Desvanecer y eliminar después de 3 segundos
                setTimeout(() => {
                    mensaje.classList.remove('mostrar');
                    setTimeout(() => mensaje.remove(), 300);
                }, 3000);
            }

            ////////////////////////////// funcoion de modificar //////////////////////////////
            // ============================================
            // FUNCIÓN PARA MODIFICAR REGISTROS EN SUPABASE
            // ============================================
            async function modificarRegistroSupabase() {
                try {
                    // 1. Mostrar modal para seleccionar rango de fechas a buscar
                    const modal = document.createElement('div');
                    modal.className = 'modal no-print';
                    modal.style.display = 'flex';

                    modal.innerHTML = `
            <div class="modal-content" style="max-width: 500px;">
                <h3>🔧 Modificar Registro</h3>
                <div class="input-group">
                    <label>📅 Fecha Inicio del Registro:</label>
                    <input type="date" id="modificarFechaInicio" value="${document.getElementById('fechaInicio').value}">
                </div>
                <div class="input-group">
                    <label>🎯 Fecha Fin del Registro:</label>
                    <input type="date" id="modificarFechaFin" value="${document.getElementById('fechaFin').value}">
                </div>
                <div class="modal-buttons" style="margin-top: 20px;">
                    <button onclick="buscarRegistrosParaModificar()" class="btn-primary">🔍 Buscar Registros</button>
                    <button onclick="cerrarModalModificar()" class="btn-secondary">Cancelar</button>
                </div>
                <div id="resultadosBusquedaModificar" style="margin-top: 15px;"></div>
            </div>
        `;

                    document.body.appendChild(modal);

                    // Función para cerrar el modal
                    window.cerrarModalModificar = function () {
                        document.body.removeChild(modal);
                    };

                    // Cerrar al hacer clic fuera
                    modal.addEventListener('click', function (e) {
                        if (e.target === this) {
                            cerrarModalModificar();
                        }
                    });

                } catch (error) {
                    console.error("Error en modificarRegistroSupabase:", error);
                    mostrarMensaje('❌ Error: ' + error.message);
                }
            }

            // ============================================
            // BUSCAR REGISTROS PARA MODIFICAR
            // ============================================
            async function buscarRegistrosParaModificar() {
                try {
                    const fechaInicio = document.getElementById('modificarFechaInicio').value;
                    const fechaFin = document.getElementById('modificarFechaFin').value;

                    if (!fechaInicio || !fechaFin) {
                        mostrarMensaje('⚠️ Selecciona ambas fechas');
                        return;
                    }

                    // Generar ID para buscar
                    const idBuscar = `${fechaInicio.replace(/-/g, '')}-${fechaFin.replace(/-/g, '')}`;

                    mostrarMensaje('🔍 Buscando registros...');

                    // Buscar en Supabase
                    const { data, error } = await supabaseClient
                        .from('pizarra_datos')
                        .select('*')
                        .eq('id', idBuscar)
                        .order('updated_at', { ascending: false });

                    if (error) throw error;

                    const resultadosDiv = document.getElementById('resultadosBusquedaModificar');

                    if (!data || data.length === 0) {
                        resultadosDiv.innerHTML = `
                <div class="sin-resultados" style="text-align: center; padding: 20px; background: #fff5f5; border-radius: 8px;">
                    <p>📭 No se encontraron registros para las fechas ${fechaInicio} al ${fechaFin}</p>
                    <p><small>ID buscado: ${idBuscar}</small></p>
                </div>
            `;
                        return;
                    }

                    // Mostrar resultados
                    let html = `
            <div class="resultados-modificar">
                <h4>📋 Registros Encontrados (${data.length})</h4>
                <div style="max-height: 300px; overflow-y: auto; margin: 15px 0;">
        `;

                    data.forEach((registro, index) => {
                        const fechaActualizacion = registro.updated_at ?
                            new Date(registro.updated_at).toLocaleString('es-ES') :
                            'Sin fecha';

                        // Intentar extraer información del data
                        let infoResumen = 'Sin información';
                        try {
                            const datos = JSON.parse(registro.data);
                            const info = [];
                            if (datos.numeroInicioValor) info.push(`🚀 Inicio: ${datos.numeroInicioValor}`);
                            if (datos.numeroFinValor) info.push(`🎯 Fin: ${datos.numeroFinValor}`);
                            if (datos.numerosEliminados && Array.isArray(datos.numerosEliminados)) {
                                info.push(`🗑️ ${datos.numerosEliminados.length} eliminados`);
                            }
                            if (datos.numerosResaltados && Object.keys(datos.numerosResaltados).length > 0) {
                                info.push(`🎨 ${Object.keys(datos.numerosResaltados).length} resaltados`);
                            }
                            if (datos.intercambios && Object.keys(datos.intercambios).length > 0) {
                                info.push(`🔄 ${Object.keys(datos.intercambios).length} intercambios`);
                            }
                            infoResumen = info.join(' | ');
                        } catch (e) {
                            infoResumen = 'Error al leer datos';
                        }

                        html += `
                <div style="background: ${index % 2 === 0 ? '#f8f9fa' : 'white'}; 
                           padding: 12px; margin: 8px 0; border-radius: 6px; 
                           border: 1px solid #e0e0e0;">
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                        <strong>Registro #${index + 1}</strong>
                        <small style="color: #666;">ID: ${registro.id}</small>
                    </div>
                    <div style="margin: 8px 0; font-size: 0.9em;">
                        <div>🕐 <strong>Actualizado:</strong> ${fechaActualizacion}</div>
                        <div>📊 <strong>Contenido:</strong> ${infoResumen}</div>
                    </div>
                    <div style="display: flex; gap: 8px; margin-top: 10px;">
                        <button onclick="cargarParaEditar('${registro.id}')" 
                                style="background: #007bff; color: white; border: none; padding: 6px 12px; 
                                       border-radius: 4px; font-size: 0.85em; cursor: pointer; flex: 1;">
                            ✏️ Editar
                        </button>
                        <button onclick="eliminarRegistro('${registro.id}', '${fechaInicio} al ${fechaFin}')" 
                                style="background: #dc3545; color: white; border: none; padding: 6px 12px; 
                                       border-radius: 4px; font-size: 0.85em; cursor: pointer; flex: 1;">
                            🗑️ Eliminar
                        </button>
                    </div>
                </div>
            `;
                    });

                    html += `</div></div>`;
                    resultadosDiv.innerHTML = html;

                } catch (error) {
                    console.error("Error en buscarRegistrosParaModificar:", error);
                    mostrarMensaje('❌ Error al buscar: ' + error.message);
                }
            }

            // ============================================
            // CARGAR REGISTRO PARA EDITAR
            // ============================================
            async function cargarParaEditar(idRegistro) {
                try {
                    mostrarMensaje('🔄 Cargando registro para editar...');

                    // Obtener el registro
                    const { data, error } = await supabaseClient
                        .from('pizarra_datos')
                        .select('*')
                        .eq('id', idRegistro)
                        .single();

                    if (error) throw error;

                    if (!data) {
                        mostrarMensaje('❌ Registro no encontrado');
                        return;
                    }

                    // Parsear datos
                    const datosRegistro = JSON.parse(data.data);

                    // Cerrar modal anterior
                    const modalAnterior = document.querySelector('.modal[style*="display: flex"]');
                    if (modalAnterior) {
                        modalAnterior.style.display = 'none';
                    }

                    // Crear modal de edición
                    const modal = document.createElement('div');
                    modal.className = 'modal no-print';
                    modal.style.display = 'flex';

                    modal.innerHTML = `
            <div class="modal-content" style="max-width: 600px; max-height: 90vh;">
                <h3>✏️ Editar Registro: ${idRegistro}</h3>
                
                <div style="margin: 15px 0; padding: 15px; background: #e7f3ff; border-radius: 8px;">
                    <p><strong>📅 Rango:</strong> ${datosRegistro.fechaInicio} al ${datosRegistro.fechaFin}</p>
                    <p><strong>🚀 Inicio:</strong> ${datosRegistro.numeroInicioValor} | 
                       <strong>🎯 Fin:</strong> ${datosRegistro.numeroFinValor}</p>
                    <p><strong>📊 Estadísticas:</strong> 
                       ${datosRegistro.secuenciaCompleta?.length || 0} números | 
                       ${datosRegistro.numerosEliminados?.length || 0} eliminados | 
                       ${datosRegistro.numerosResaltados ? Object.keys(datosRegistro.numerosResaltados).length : 0} resaltados
                    </p>
                </div>
                
                <div style="margin: 20px 0;">
                    <h4>🔄 ¿Qué deseas hacer?</h4>
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 15px; margin: 15px 0;">
                        <button onclick="reemplazarConActual('${idRegistro}')" class="btn-primary" style="padding: 15px;">
                            🔄 Reemplazar con estado actual
                        </button>
                        <button onclick="modificarManualmente('${idRegistro}', '${data.data.replace(/'/g, "\\'")}')" class="btn-warning" style="padding: 15px;">
                            ✏️ Editar manualmente (JSON)
                        </button>
                        <button onclick="duplicarRegistro('${idRegistro}')" class="btn-success" style="padding: 15px;">
                            📋 Duplicar registro
                        </button>
                    </div>
                </div>
                
                <div class="modal-buttons">
                    <button onclick="cerrarModalActual()" class="btn-secondary">Cancelar</button>
                    <button onclick="descargarRegistro('${idRegistro}')" class="btn-info">📥 Descargar JSON</button>
                </div>
            </div>
        `;

                    document.body.appendChild(modal);

                    // Función para cerrar
                    window.cerrarModalActual = function () {
                        document.body.removeChild(modal);
                    };

                    // Cerrar al hacer clic fuera
                    modal.addEventListener('click', function (e) {
                        if (e.target === this) {
                            cerrarModalActual();
                        }
                    });

                } catch (error) {
                    console.error("Error en cargarParaEditar:", error);
                    mostrarMensaje('❌ Error: ' + error.message);
                }
            }

            // ============================================
            // REEMPLAZAR REGISTRO CON ESTADO ACTUAL
            // ============================================
            async function reemplazarConActual(idRegistro) {
                if (!confirm('¿Estás seguro de reemplazar este registro con el estado actual de la pizarra?')) {
                    return;
                }

                try {
                    mostrarMensaje('🔄 Reemplazando registro...');

                    // Extraer fechas del ID (formato: YYYYMMDD-YYYYMMDD)
                    const [fechaInicioId, fechaFinId] = idRegistro.split('-');
                    const fechaInicio = `${fechaInicioId.substring(0, 4)}-${fechaInicioId.substring(4, 6)}-${fechaInicioId.substring(6, 8)}`;
                    const fechaFin = `${fechaFinId.substring(0, 4)}-${fechaFinId.substring(4, 6)}-${fechaFinId.substring(6, 8)}`;

                    // Calcular total de días
                    const d1 = new Date(fechaInicio + "T00:00:00");
                    const d2 = new Date(fechaFin + "T00:00:00");
                    const totalDias = Math.ceil(Math.abs(d2 - d1) / (1000 * 60 * 60 * 24)) + 1;

                    // Rotar secuencia para el registro
                    const secuenciaRotada = [
                        ...secuenciaCompleta.slice(indiceInicioGlobal),
                        ...secuenciaCompleta.slice(0, indiceInicioGlobal)
                    ];

                    // Crear nuevo objeto
                    const estadoActualizado = {
                        secuenciaCompleta: secuenciaRotada,
                        numerosEliminados: Array.from(numerosEliminados),
                        numerosNuevos: numerosNuevos,
                        numerosResaltados: numerosResaltados,
                        fechaInicio: fechaInicio,
                        fechaFin: fechaFin,
                        totalDiasMostrar: totalDias,
                        indiceInicioGlobal: 0,
                        numeroInicioValor: secuenciaCompleta[indiceInicioGlobal],
                        numeroFinValor: obtenerNumeroFinSecuencia(),
                        intercambios: db_intercambios,
                        esCopia: true,
                        ultimaModificacion: new Date().toISOString(),
                        modificadoPor: 'Usuario'
                    };

                    const dataJson = JSON.stringify(estadoActualizado);

                    // Actualizar en Supabase
                    const { error } = await supabaseClient
                        .from('pizarra_datos')
                        .update({
                            data: dataJson,
                            updated_at: new Date().toISOString()
                        })
                        .eq('id', idRegistro);

                    if (error) throw error;

                    mostrarMensaje(`✅ Registro ${idRegistro} actualizado con el estado actual`);
                    cerrarModalActual();

                } catch (error) {
                    console.error("Error en reemplazarConActual:", error);
                    mostrarMensaje('❌ Error: ' + error.message);
                }
            }

            // ============================================
            // EDITAR MANUALMENTE (JSON)
            // ============================================
            async function modificarManualmente(idRegistro, datosJSON) {
                try {
                    // Crear modal para edición manual
                    const modal = document.createElement('div');
                    modal.className = 'modal no-print';
                    modal.style.display = 'flex';

                    modal.innerHTML = `
            <div class="modal-content" style="max-width: 800px; max-height: 90vh;">
                <h3>✏️ Edición Manual - ${idRegistro}</h3>
                <p><small>⚠️ Solo para usuarios avanzados. Modifica con cuidado.</small></p>
                
                <div style="margin: 15px 0;">
                    <textarea id="jsonEditor" style="width: 100%; height: 400px; font-family: 'Courier New', monospace; 
                              font-size: 12px; padding: 10px; border: 1px solid #ddd; border-radius: 4px;">${datosJSON}</textarea>
                </div>
                
                <div style="margin: 10px 0; font-size: 0.9em; color: #666;">
                    <p><strong>📋 Validación JSON:</strong> <span id="jsonStatus">✅ Válido</span></p>
                </div>
                
                <div class="modal-buttons">
                    <button onclick="validarJSON()" class="btn-info">✓ Validar JSON</button>
                    <button onclick="guardarCambiosJSON('${idRegistro}')" class="btn-success">💾 Guardar Cambios</button>
                    <button onclick="cerrarModalJSON()" class="btn-secondary">Cancelar</button>
                </div>
            </div>
        `;

                    document.body.appendChild(modal);

                    // Validar JSON inicialmente
                    setTimeout(validarJSON, 100);

                    // Función para validar JSON
                    window.validarJSON = function () {
                        const textarea = document.getElementById('jsonEditor');
                        try {
                            JSON.parse(textarea.value);
                            document.getElementById('jsonStatus').innerHTML = '✅ JSON válido';
                            document.getElementById('jsonStatus').style.color = '#28a745';
                        } catch (error) {
                            document.getElementById('jsonStatus').innerHTML = `❌ Error: ${error.message}`;
                            document.getElementById('jsonStatus').style.color = '#dc3545';
                        }
                    };

                    // Función para guardar cambios
                    window.guardarCambiosJSON = async function (id) {
                        const textarea = document.getElementById('jsonEditor');

                        try {
                            JSON.parse(textarea.value); // Validar primero

                            if (!confirm('¿Estás seguro de guardar los cambios en este registro?')) {
                                return;
                            }

                            mostrarMensaje('💾 Guardando cambios...');

                            const { error } = await supabaseClient
                                .from('pizarra_datos')
                                .update({
                                    data: textarea.value,
                                    updated_at: new Date().toISOString()
                                })
                                .eq('id', id);

                            if (error) throw error;

                            mostrarMensaje(`✅ Registro ${id} actualizado`);
                            cerrarModalJSON();

                        } catch (error) {
                            alert(`❌ Error en el JSON: ${error.message}\n\nCorrige el error antes de guardar.`);
                        }
                    };

                    // Función para cerrar
                    window.cerrarModalJSON = function () {
                        document.body.removeChild(modal);
                    };

                    // Cerrar al hacer clic fuera
                    modal.addEventListener('click', function (e) {
                        if (e.target === this) {
                            cerrarModalJSON();
                        }
                    });

                } catch (error) {
                    console.error("Error en modificarManualmente:", error);
                    mostrarMensaje('❌ Error: ' + error.message);
                }
            }

            // ============================================
            // DUPLICAR REGISTRO
            // ============================================
            async function duplicarRegistro(idRegistro) {
                try {
                    // Obtener registro original
                    const { data, error } = await supabaseClient
                        .from('pizarra_datos')
                        .select('*')
                        .eq('id', idRegistro)
                        .single();

                    if (error) throw error;

                    // Crear nuevo ID con sufijo _copia
                    const nuevoId = `${idRegistro}_copia_${Date.now().toString().slice(-6)}`;

                    // Crear modal para configurar nueva fecha
                    const modal = document.createElement('div');
                    modal.className = 'modal no-print';
                    modal.style.display = 'flex';

                    modal.innerHTML = `
            <div class="modal-content" style="max-width: 500px;">
                <h3>📋 Duplicar Registro</h3>
                <p>Original: <strong>${idRegistro}</strong></p>
                <p>Nuevo ID: <strong>${nuevoId}</strong></p>
                
                <div class="input-group">
                    <label>📅 Nueva Fecha Inicio (opcional):</label>
                    <input type="date" id="nuevaFechaInicio">
                </div>
                
                <div class="input-group">
                    <label>🎯 Nueva Fecha Fin (opcional):</label>
                    <input type="date" id="nuevaFechaFin">
                </div>
                
                <div style="margin: 15px 0; padding: 10px; background: #fff3cd; border-radius: 6px;">
                    <small>⚠️ Deja en blanco para usar las mismas fechas del original</small>
                </div>
                
                <div class="modal-buttons">
                    <button onclick="procesarDuplicacion('${idRegistro}', '${nuevoId}', '${data.data.replace(/'/g, "\\'")}')" 
                            class="btn-success">📋 Crear Copia</button>
                    <button onclick="cerrarModalDuplicar()" class="btn-secondary">Cancelar</button>
                </div>
            </div>
        `;

                    document.body.appendChild(modal);

                    // Función para cerrar
                    window.cerrarModalDuplicar = function () {
                        document.body.removeChild(modal);
                    };

                    // Cerrar al hacer clic fuera
                    modal.addEventListener('click', function (e) {
                        if (e.target === this) {
                            cerrarModalDuplicar();
                        }
                    });

                } catch (error) {
                    console.error("Error en duplicarRegistro:", error);
                    mostrarMensaje('❌ Error: ' + error.message);
                }
            }

            // ============================================
            // PROCESAR DUPLICACIÓN
            // ============================================
            async function procesarDuplicacion(idOriginal, nuevoId, datosOriginal) {
                try {
                    const nuevaFechaInicio = document.getElementById('nuevaFechaInicio').value;
                    const nuevaFechaFin = document.getElementById('nuevaFechaFin').value;

                    // Parsear datos originales
                    let datos = JSON.parse(datosOriginal);

                    // Actualizar fechas si se proporcionaron nuevas
                    if (nuevaFechaInicio) {
                        datos.fechaInicio = nuevaFechaInicio;
                    }
                    if (nuevaFechaFin) {
                        datos.fechaFin = nuevaFechaFin;
                    }

                    // Agregar metadata de duplicación
                    datos.duplicadoDe = idOriginal;
                    datos.fechaDuplicacion = new Date().toISOString();

                    const datosActualizados = JSON.stringify(datos);

                    // Guardar en Supabase
                    const { error } = await supabaseClient
                        .from('pizarra_datos')
                        .insert([{
                            id: nuevoId,
                            data: datosActualizados,
                            updated_at: new Date().toISOString()
                        }]);

                    if (error) throw error;

                    mostrarMensaje(`✅ Registro duplicado como ${nuevoId}`);
                    cerrarModalDuplicar();

                } catch (error) {
                    console.error("Error en procesarDuplicacion:", error);
                    mostrarMensaje('❌ Error: ' + error.message);
                }
            }

            // ============================================
            // ELIMINAR REGISTRO
            // ============================================
            async function eliminarRegistro(idRegistro, descripcion) {
                if (!confirm(`¿Estás seguro de eliminar el registro?\n\nID: ${idRegistro}\n${descripcion}\n\nEsta acción no se puede deshacer.`)) {
                    return;
                }

                try {
                    mostrarMensaje('🗑️ Eliminando registro...');

                    const { error } = await supabaseClient
                        .from('pizarra_datos')
                        .delete()
                        .eq('id', idRegistro);

                    if (error) throw error;

                    mostrarMensaje(`✅ Registro ${idRegistro} eliminado`);

                    // Verificar si la pizarra eliminada es la que está cargada actualmente
                    const fInicioUI = document.getElementById('fechaInicio')?.value || '';
                    const fFinUI = document.getElementById('fechaFin')?.value || '';
                    const idActual = fInicioUI && fFinUI ? `${fInicioUI.replace(/-/g, '')}-${fFinUI.replace(/-/g, '')}` : '';

                    if (idRegistro === idActual || idRegistro === 'pizarra_actual') {
                        // La pizarra eliminada es la activa → cargar la más reciente que quede
                        mostrarMensaje('🔄 Cargando la pizarra más reciente disponible...');
                        try {
                            const { data: remaining } = await supabaseClient
                                .from('pizarra_datos')
                                .select('id, data')
                                .neq('id', 'global_unidades_status')
                                .neq('id', 'mantenimiento_v1')
                                .neq('id', 'pizarra_actual')
                                .order('updated_at', { ascending: false });
                            
                            const validRecords = (remaining || []).filter(r => /^\d{8}-\d{8}$/.test(r.id));
                            
                            if (validRecords.length > 0) {
                                const nextRecord = validRecords[0];
                                const datosNext = typeof nextRecord.data === 'string' ? JSON.parse(nextRecord.data) : nextRecord.data;
                                aplicarDatosPizarra(datosNext, nextRecord.id);
                                generarDias();
                                mostrarMensaje(`✅ Registro eliminado. Se cargó la pizarra: ${nextRecord.id}`);
                            } else {
                                // No quedan pizarras, limpiar estado
                                numerosResaltados = {};
                                db_intercambios = {};
                                localStorage.setItem('numerosResaltados', '{}');
                                localStorage.setItem('db_intercambios', '{}');
                                mostrarMensaje('✅ Registro eliminado. No hay más pizarras disponibles.');
                            }
                        } catch (e) { console.warn('Error cargando siguiente pizarra:', e); }
                    }

                    // Recargar listas si están abiertas
                    setTimeout(() => {
                        const resultadosDiv = document.getElementById('resultadosBusquedaModificar');
                        if (resultadosDiv) {
                            const buscarBtn = document.querySelector('button[onclick*="buscarRegistrosParaModificar"]');
                            if (buscarBtn) buscarBtn.click();
                        }
                        if (document.getElementById('modalGestionPizarras')) {
                            if (typeof actualizarListaPizarrasGestion === 'function') {
                                actualizarListaPizarrasGestion();
                            }
                        }
                    }, 1000);

                } catch (error) {
                    console.error("Error en eliminarRegistro:", error);
                    mostrarMensaje('❌ Error: ' + error.message);
                }
            }

            async function abrirModalGestionPizarras() {
                const modalId = 'modalGestionPizarras';
                let modal = document.getElementById(modalId);
                if (!modal) {
                    modal = document.createElement('div');
                    modal.className = 'modal no-print';
                    modal.id = modalId;
                    modal.style.display = 'flex';
                    modal.innerHTML = `
                        <div class="modal-content" style="max-width: 900px; width: 95%; background: #f8fafc; border: 2px solid #3498db; box-shadow: 0 15px 40px rgba(0,0,0,0.3);">
                            <h3 style="text-align: center; color: #2d3748; border-bottom: 3px solid #3498db; padding-bottom: 15px; margin-bottom: 20px; font-size: 1.4em; display: flex; align-items: center; justify-content: center; gap: 10px;">
                                🗂️ Gestión de Pizarras Registradas
                            </h3>
                            <div id="pizarra-activa-info" style="margin-bottom: 15px; padding: 12px; background: #ebf8ff; border-radius: 10px; border: 1px solid #bee3f8; font-size: 0.95em; color: #2c5282;">
                                ⏳ Cargando información de pizarra activa...
                            </div>
                            <div id="lista-pizarras-registradas" style="max-height: 550px; overflow-y: auto; background: white; padding: 10px; border-radius: 12px; border: 1px solid #e2e8f0; box-shadow: inset 0 2px 4px rgba(0,0,0,0.05);">
                                ⏳ Cargando listado de pizarras...
                            </div>
                            <div class="modal-buttons" style="margin-top: 25px; display: flex; gap: 15px;">
                                <button onclick="document.getElementById('${modalId}').remove()" class="btn-secondary" style="background: #718096; flex: 1; padding: 12px;">Cerrar</button>
                                <button onclick="actualizarListaPizarrasGestion()" class="btn-info" style="background: #3498db; flex: 1; padding: 12px;">🔄 Refrescar Lista</button>
                            </div>
                        </div>
                    `;
                    document.body.appendChild(modal);
                } else {
                    modal.style.display = 'flex';
                }
                actualizarListaPizarrasGestion();
            }

            async function actualizarListaPizarrasGestion() {
                const listaDiv = document.getElementById('lista-pizarras-registradas');
                const activaDiv = document.getElementById('pizarra-activa-info');
                if (!listaDiv) return;

                listaDiv.innerHTML = '<div style="text-align:center; padding:40px;"><div class="loader" style="margin: 0 auto;"></div><p style="margin-top:10px;">Obteniendo datos de Supabase...</p></div>';

                try {
                    const { data: activaData } = await supabaseClient.from('pizarra_datos').select('data').eq('id', 'pizarra_activa').maybeSingle();
                    let activeId = null;
                    if (activaData && activaData.data) {
                        const parsed = typeof activaData.data === 'string' ? JSON.parse(activaData.data) : activaData.data;
                        activeId = parsed.active_id;
                    }
                    activaDiv.innerHTML = activeId
                        ? `📌 <strong>Pizarra Activa en Consulta:</strong> <span style="background: #3182ce; color: white; padding: 2px 10px; border-radius: 20px; font-weight: 800; margin-left:8px;">${activeId}</span>`
                        : `📌 <strong>Pizarra Activa en Consulta:</strong> <span style="color: #718096; font-style: italic; margin-left:8px;">Por defecto (la más reciente habilitada)</span>`;

                    const { data, error } = await supabaseClient
                        .from('pizarra_datos')
                        .select('*')
                        .neq('id', 'config_mantenimiento')
                        .neq('id', 'pizarra_activa')
                        .neq('id', 'global_unidades_status')
                        .neq('id', 'mantenimiento_v1')
                        .neq('id', 'pizarra_actual')
                        .order('updated_at', { ascending: false });

                    if (error) throw error;

                    // Filtrar solo registros con ID tipo fecha (20260413-20260510) según solicitud
                    const filteredData = (data || []).filter(reg => /^\d{8}-\d{8}$/.test(reg.id));

                    if (filteredData.length === 0) {
                        listaDiv.innerHTML = '<div style="text-align:center; padding: 40px; color: #a0aec0;">📭 No hay pizarras registradas en el historial.</div>';
                        return;
                    }

                    let html = `
                        <table style="width: 100%; border-collapse: separate; border-spacing: 0 8px; font-size: 0.9em;">
                            <thead>
                                <tr style="background: #4a5568; color: white;">
                                    <th style="padding: 12px; text-align: left; border-radius: 8px 0 0 8px;">ID / Rango de Fechas</th>
                                    <th style="padding: 12px;">Última Edición</th>
                                    <th style="padding: 12px;">Estado</th>
                                    <th style="padding: 12px; border-radius: 0 8px 8px 0;">Acciones de Gestión</th>
                                </tr>
                            </thead>
                            <tbody>
                    `;

                    filteredData.forEach(reg => {
                        const dParsed = typeof reg.data === 'string' ? JSON.parse(reg.data) : reg.data;
                        const isDisabled = dParsed.disabled === true;
                        const isActive = reg.id === activeId;
                        const statusBadge = isDisabled
                            ? '<span style="background: #fff5f5; color: #c53030; padding: 4px 10px; border-radius: 12px; font-size: 0.8em; font-weight: 700; border: 1px solid #feb2b2;">🚫 Deshabilitada</span>'
                            : '<span style="background: #f0fff4; color: #2f855a; padding: 4px 10px; border-radius: 12px; font-size: 0.8em; font-weight: 700; border: 1px solid #c6f6d5;">✅ Habilitada</span>';

                        const rowStyle = isActive ? 'background: #ebf8ff; box-shadow: 0 0 0 2px #3182ce inset;' : '';

                        html += `
                            <tr style="background: #fff; transform: scale(1); transition: transform 0.2s; box-shadow: 0 2px 4px rgba(0,0,0,0.05); ${rowStyle}">
                                <td style="padding: 12px; border-radius: 8px 0 0 8px;">
                                    <div style="font-weight: 800; color: #2d3748; font-size: 1.1em;">${reg.id}</div>
                                    <div style="color: #718096; font-size: 0.85em;">📅 ${dParsed.fechaInicio || '---'} al ${dParsed.fechaFin || '---'}</div>
                                </td>
                                <td style="padding: 12px; text-align: center; color: #4a5568;">
                                    ${new Date(reg.updated_at).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })}
                                </td>
                                <td style="padding: 12px; text-align: center;">${statusBadge}</td>
                                <td style="padding: 12px; border-radius: 0 8px 8px 0;">
                                    <div style="display: flex; gap: 8px; justify-content: center;">
                                        <button onclick="setAsPizarraActiva('${reg.id}')" class="btn-primary" style="padding: 6px 12px; font-size: 0.8em; min-width: 80px; ${isActive ? 'background: #cbd5e0; cursor: not-allowed;' : ''}" ${isActive ? 'disabled' : ''}>
                                            ${isActive ? '📌 Activa' : '🎯 Consultap'}
                                        </button>
                                        <button onclick="toggleEstadoPizarra('${reg.id}', ${isDisabled})" class="btn-warning" style="padding: 6px 12px; font-size: 0.8em; min-width: 90px; background: ${isDisabled ? '#48bb78' : '#ed8936'}; color: white;">
                                            ${isDisabled ? '🔓 Habilitar' : '🔒 Deshab.'}
                                        </button>
                                        <button onclick="eliminarRegistro('${reg.id}', 'Desde el Gestor')" class="btn-danger" style="padding: 6px 10px; font-size: 0.8em; min-width: 35px;">🗑️</button>
                                    </div>
                                </td>
                            </tr>
                        `;
                    });

                    html += '</tbody></table>';
                    listaDiv.innerHTML = html;

                } catch (e) {
                    listaDiv.innerHTML = `<div style="background: #fff5f5; color: #c53030; padding: 20px; border-radius: 8px; border: 1px solid #feb2b2;">❌ Error al cargar listado: ${e.message}</div>`;
                }
            }

            async function setAsPizarraActiva(id) {
                if (!confirm(`¿Confirmas que deseas mostrar la pizarra [${id}] en la página de Consulta de Controladores (consultap.html)?`)) return;
                try {
                    const { error } = await supabaseClient.from('pizarra_datos').upsert({
                        id: 'pizarra_activa',
                        data: JSON.stringify({ active_id: id }),
                        updated_at: new Date().toISOString()
                    });
                    if (error) throw error;
                    mostrarMensaje('✅ Pizarra marcada como ACTIVA para Consulta');
                    actualizarListaPizarrasGestion();
                } catch (e) {
                    mostrarMensaje('❌ Error al activar: ' + e.message);
                }
            }

            async function toggleEstadoPizarra(id, currentDisabled) {
                const accion = currentDisabled ? 'HABILITAR' : 'DESHABILITAR';
                if (!confirm(`¿Deseas ${accion} la pizarra ${id}?`)) return;

                try {
                    const { data: reg, error: getErr } = await supabaseClient.from('pizarra_datos').select('*').eq('id', id).single();
                    if (getErr || !reg) throw new Error("No se pudo obtener el registro");

                    const dParsed = typeof reg.data === 'string' ? JSON.parse(reg.data) : reg.data;
                    dParsed.disabled = !currentDisabled;

                    const { error } = await supabaseClient.from('pizarra_datos').update({
                        data: JSON.stringify(dParsed),
                        updated_at: new Date().toISOString()
                    }).eq('id', id);

                    if (error) throw error;
                    mostrarMensaje(`✅ Pizarra ${dParsed.disabled ? 'DESHABILITADA' : 'HABILITADA'} correctamente`);
                    actualizarListaPizarrasGestion();
                } catch (e) {
                    mostrarMensaje('❌ Error al cambiar estado: ' + e.message);
                }
            }

            // ============================================
            // DESCARGAR REGISTRO
            // ============================================
            async function descargarRegistro(idRegistro) {
                try {
                    const { data, error } = await supabaseClient
                        .from('pizarra_datos')
                        .select('*')
                        .eq('id', idRegistro)
                        .single();

                    if (error) throw error;

                    // Crear contenido para descargar
                    const contenido = {
                        metadata: {
                            id: data.id,
                            fechaDescarga: new Date().toISOString(),
                            updated_at: data.updated_at
                        },
                        data: JSON.parse(data.data)
                    };

                    const jsonStr = JSON.stringify(contenido, null, 2);
                    const blob = new Blob([jsonStr], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);

                    // Crear enlace de descarga
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `pizarra_${idRegistro}_${new Date().toISOString().split('T')[0]}.json`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(url);

                    mostrarMensaje('📥 Descarga iniciada');

                } catch (error) {
                    console.error("Error en descargarRegistro:", error);
                    mostrarMensaje('❌ Error: ' + error.message);
                }
            }

            // ============================================
            // AGREGAR BOTÓN DE MODIFICAR A LA INTERFAZ
            // ============================================

            // ============================================
            // INICIALIZAR BOTÓN DE MODIFICAR
            // ============================================
            document.addEventListener('DOMContentLoaded', function () {
                // Agregar botón de modificar después de cargar todo
                //  setTimeout(agregarBotonModificar, 1500);
            });

            // Función auxiliar que debe estar en tu script principal
            function actualizarSecuenciaMaestra(nuevaSecuencia) {
                secuenciaCompleta = nuevaSecuencia;
                renderizarPizarra(); // Refresca la vista principal
                guardarEnLocalStorage(); // Si usas persistencia
            }

            function consultarSecuenciaHTML() {
                const ventanaConsulta = window.open('', '_blank');

                // Copiamos el estilo y la estructura de la pizarra actual
                const estilos = document.head.innerHTML;
                const contenidoPizarra = document.getElementById('pizarra').innerHTML;

                ventanaConsulta.document.write(`
        <html>
        <head>
            \${estilos}
            <style>
                body { background: white !important; padding: 40px; }
                .botones-accion, .input-section, .instrucciones { display: none !important; }
                .container { box-shadow: none; border: 1px solid #eee; }
                h1 { background: #333; }
            </style>
        </head>
        <body>
            <div class="container">
                <h1>Reporte Final de Secuencia</h1>
                <div id="pizarra" class="pizarra">\${contenidoPizarra}</div>
            </div>
            <script>window.print();<\/script>
        </body>
        </html>
    `);
                ventanaConsulta.document.close();
            }

            // ============================================
            // FUNCIÓN PARA MODIFICAR - CARGAR REGISTRO EN PÁGINA ACTUAL
            // ============================================
            async function modificarCargarRegistro() {
                try {
                    // Crear modal para ingresar fechas
                    const modal = document.createElement('div');
                    modal.className = 'modal no-print';
                    modal.style.display = 'flex';

                    modal.innerHTML = `
            <div class="modal-content" style="max-width: 450px;">
                <h3>📅 Modificar - Cargar Registro</h3>
                
                <div style="background: #e7f3ff; padding: 12px; border-radius: 8px; margin-bottom: 20px;">
                    <strong>📋 Instrucciones:</strong>
                    <ul style="margin: 8px 0 0 20px; color: #0066cc;">
                        <li>Selecciona la fecha de inicio y fecha final</li>
                        <li>Se buscará el registro guardado en Supabase</li>
                        <li>La pizarra actual se reemplazará con ese registro</li>
                    </ul>
                </div>
                
                <div class="input-group" style="margin-bottom: 15px;">
                    <label>📅 Fecha Inicial</label>
                    <input type="date" id="modifFechaInicioCargar" value="${document.getElementById('fechaInicio').value}">
                </div>

                <div class="input-group" style="margin-bottom: 20px;">
                    <label>🎯 Fecha Final</label>
                    <input type="date" id="modifFechaFinCargar" value="${document.getElementById('fechaFin').value}">
                </div>
                
                <div class="modal-buttons">
                    <button onclick="buscarYCargarRegistroAhora()" class="btn-success" style="flex: 2;">
                        🔍 Buscar y Cargar
                    </button>
                    <button onclick="cerrarModalModificarCargar()" class="btn-secondary" style="flex: 1;">
                        Cancelar
                    </button>
                </div>
                
                <div id="resultadoModificarCargar" style="margin-top: 20px;"></div>
            </div>
        `;

                    document.body.appendChild(modal);

                    // Función para cerrar modal
                    window.cerrarModalModificarCargar = function () {
                        document.body.removeChild(modal);
                    };

                    // Cerrar al hacer clic fuera
                    modal.addEventListener('click', function (e) {
                        if (e.target === this) {
                            cerrarModalModificarCargar();
                        }
                    });

                } catch (error) {
                    console.error("Error en modificarCargarRegistro:", error);
                    mostrarMensaje('❌ Error: ' + error.message);
                }
            }

            // ============================================
            // BUSCAR Y CARGAR REGISTRO - VERSIÓN CORREGIDA
            // ============================================
            async function buscarYCargarRegistroAhora() {
                const fechaInicio = document.getElementById('modifFechaInicioCargar').value;
                const fechaFin = document.getElementById('modifFechaFinCargar').value;

                if (!fechaInicio || !fechaFin) {
                    mostrarMensaje('❌ Debes seleccionar ambas fechas');
                    return;
                }

                // Generar ID en formato YYYYMMDD-YYYYMMDD
                const idBuscar = `${fechaInicio.replace(/-/g, '')}-${fechaFin.replace(/-/g, '')}`;

                const resultadosDiv = document.getElementById('resultadoModificarCargar');
                resultadosDiv.innerHTML = `<div style="text-align: center; padding: 15px;">🔍 Buscando registro: ${idBuscar}...</div>`;

                try {
                    mostrarMensaje(`🔍 Buscando registro: ${idBuscar}`);

                    // Buscar en Supabase por ID exacto
                    const { data, error } = await supabaseClient
                        .from('pizarra_datos')
                        .select('*')
                        .eq('id', idBuscar);

                    if (error) throw error;

                    if (!data || data.length === 0) {
                        resultadosDiv.innerHTML = `
                <div style="background: #fff3cd; padding: 15px; border-radius: 6px; color: #856404; text-align: center;">
                    <p style="font-size: 1.1em; margin-bottom: 10px;">📭 No se encontró registro para:</p>
                    <p><strong>${fechaInicio} al ${fechaFin}</strong></p>
                    <p style="margin-top: 10px; font-size: 0.9em;">ID buscado: ${idBuscar}</p>
                    <button onclick="cerrarModalModificarCargar()" class="btn-secondary" style="margin-top: 15px;">
                        Cerrar
                    </button>
                </div>
            `;
                        mostrarMensaje(`❌ No hay registro para ${fechaInicio} al ${fechaFin}`);
                        return;
                    }

                    // Tomar el registro más reciente
                    const registro = data.sort((a, b) =>
                        new Date(b.updated_at || 0) - new Date(a.updated_at || 0)
                    )[0];

                    // Parsear los datos
                    let datosRegistro;
                    try {
                        datosRegistro = typeof registro.data === 'string' ? JSON.parse(registro.data) : registro.data;
                    } catch (e) {
                        throw new Error('El formato de datos del registro no es válido');
                    }

                    // Mostrar confirmación
                    resultadosDiv.innerHTML = `
            <div style="background: #d4edda; padding: 15px; border-radius: 6px; color: #155724;">
                <p style="font-size: 1.1em; margin-bottom: 10px;">✅ Registro encontrado</p>
                <p><strong>ID:</strong> ${registro.id}</p>
                <p><strong>Actualizado:</strong> ${registro.updated_at ? new Date(registro.updated_at).toLocaleString() : 'N/A'}</p>
                <p><strong>Inicio:</strong> ${datosRegistro.numeroInicioValor || datosRegistro.secuenciaCompleta?.[0] || 'N/A'}</p>
                <p><strong>Fin:</strong> ${datosRegistro.numeroFinValor || 'N/A'}</p>
                <p><strong>Total números:</strong> ${datosRegistro.secuenciaCompleta?.length || 0}</p>
                <div style="display: flex; gap: 10px; margin-top: 15px;">
                    <button onclick="cargarRegistroEnPizarra('${registro.id}')" class="btn-success" style="flex: 2;">
                        ✅ Cargar Ahora
                    </button>
                    <button onclick="cerrarModalModificarCargar()" class="btn-secondary" style="flex: 1;">
                        Cancelar
                    </button>
                </div>
            </div>
        `;

                } catch (error) {
                    console.error("Error en buscarYCargarRegistroAhora:", error);
                    resultadosDiv.innerHTML = `
            <div style="background: #f8d7da; padding: 15px; border-radius: 6px; color: #721c24;">
                ❌ Error al buscar: ${error.message}
            </div>
        `;
                    mostrarMensaje('❌ Error al buscar registro');
                }
            }

            function aplicarDatosPizarra(datosRegistro, idRegistro) {
                try {
                    // 1. Secuencia completa
                    if (datosRegistro.secuenciaCompleta && Array.isArray(datosRegistro.secuenciaCompleta)) {
                        secuenciaCompleta = [...datosRegistro.secuenciaCompleta];
                    }

                    // 2. Números eliminados
                    numerosEliminados = datosRegistro.numerosEliminados ? [...datosRegistro.numerosEliminados] : [];

                    // 3. Números nuevos
                    numerosNuevos = datosRegistro.numerosNuevos ? [...datosRegistro.numerosNuevos] : [];

                    // 4. Números resaltados
                    numerosResaltados = datosRegistro.numerosResaltados ? JSON.parse(JSON.stringify(datosRegistro.numerosResaltados)) : {};

                    // 5. Intercambios (swap)
                    db_intercambios = datosRegistro.intercambios || datosRegistro.db_intercambios || {};

                    // 6. Fechas
                    let fechaInicioStr = datosRegistro.fechaInicio;
                    let fechaFinStr = datosRegistro.fechaFin;

                    // Si no vienen en el objeto, extraer del ID
                    if ((!fechaInicioStr || !fechaFinStr) && idRegistro && idRegistro.includes('-')) {
                        const [fechaInicioId, fechaFinId] = idRegistro.split('-');
                        if (fechaInicioId.length === 8 && fechaFinId.length === 8) {
                            fechaInicioStr = `${fechaInicioId.substring(0, 4)}-${fechaInicioId.substring(4, 6)}-${fechaInicioId.substring(6, 8)}`;
                            fechaFinStr = `${fechaFinId.substring(0, 4)}-${fechaFinId.substring(4, 6)}-${fechaFinId.substring(6, 8)}`;
                        }
                    }

                    if (fechaInicioStr && fechaFinStr) {
                        const [y1, m1, d1] = fechaInicioStr.split('-').map(Number);
                        const [y2, m2, d2] = fechaFinStr.split('-').map(Number);
                        fechaInicio = new Date(y1, m1 - 1, d1);
                        fechaFin = new Date(y2, m2 - 1, d2);
                    }

                    // 7. Calcular días totales
                    if (fechaInicio && fechaFin) {
                        const diffTime = Math.abs(fechaFin - fechaInicio);
                        totalDiasMostrar = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
                    }

                    // 8. Índice de inicio
                    indiceInicioGlobal = datosRegistro.indiceInicioGlobal || 0;

                    // ============================================
                    // ACTUALIZAR INTERFAZ
                    // ============================================
                    if (document.getElementById('fechaInicio')) document.getElementById('fechaInicio').value = formatDateForInput(fechaInicio);
                    if (document.getElementById('fechaFin')) document.getElementById('fechaFin').value = formatDateForInput(fechaFin);

                    const numeroInicioInput = document.getElementById('numeroInicio');
                    if (numeroInicioInput) {
                        numeroInicioInput.value = datosRegistro.numeroInicioValor || (secuenciaCompleta ? secuenciaCompleta[indiceInicioGlobal] : '');
                    }

                    const diasSelect = document.getElementById('diasMostrar');
                    if (diasSelect) {
                        if (totalDiasMostrar === 7) diasSelect.value = '7';
                        else if (totalDiasMostrar === 14) diasSelect.value = '14';
                        else if (totalDiasMostrar === 21) diasSelect.value = '21';
                        else if (totalDiasMostrar === 28) diasSelect.value = '28';
                        else diasSelect.value = 'custom';
                    }

                    // ============================================
                    // GUARDAR EN LOCALSTORAGE
                    // ============================================
                    localStorage.setItem('secuenciaCompleta', JSON.stringify(secuenciaCompleta));
                    localStorage.setItem('numerosEliminados', JSON.stringify(numerosEliminados));
                    localStorage.setItem('numerosNuevos', JSON.stringify(numerosNuevos));
                    localStorage.setItem('numerosResaltados', JSON.stringify(numerosResaltados));
                    localStorage.setItem('fechaInicio', fechaInicio ? fechaInicio.toISOString() : '');
                    localStorage.setItem('fechaFin', fechaFin ? fechaFin.toISOString() : '');
                    localStorage.setItem('totalDiasMostrar', totalDiasMostrar);
                    localStorage.setItem('indiceInicioGlobal', indiceInicioGlobal);
                    localStorage.setItem('intercambios', JSON.stringify(db_intercambios));

                    // ============================================
                    // REGENERAR PIZARRA
                    // ============================================
                    if (typeof generarDias === 'function') generarDias();
                    if (typeof generarSecuenciaVisual === 'function') generarSecuenciaVisual();
                    if (typeof actualizarListaEliminados === 'function') actualizarListaEliminados();

                } catch (e) {
                    console.error("Error en aplicarDatosPizarra:", e);
                }
            }

            async function cargarRegistroEnPizarra(idRegistro) {
                if (!confirm('⚠️ ¿Estás seguro?\n\nEsta acción REEMPLAZARÁ toda la pizarra actual con el registro seleccionado.')) {
                    return;
                }

                try {
                    mostrarMensaje('🔄 Cargando registro en la pizarra...');

                    const { data, error } = await supabaseClient
                        .from('pizarra_datos')
                        .select('*')
                        .eq('id', idRegistro)
                        .single();

                    if (error) throw error;
                    if (!data) throw new Error("No se encontró el registro");

                    const datosRegistro = typeof data.data === 'string' ? JSON.parse(data.data) : data.data;

                    aplicarDatosPizarra(datosRegistro, idRegistro);

                    if (typeof cerrarModalModificarCargar === 'function') cerrarModalModificarCargar();
                    if (typeof cerrarModalConsultaFinal === 'function') cerrarModalConsultaFinal();

                    mostrarMensaje(`✅ Registro cargado correctamente`);

                } catch (error) {
                    console.error("Error en cargarRegistroEnPizarra:", error);
                    mostrarMensaje('❌ Error: ' + error.message);
                }
            }

            // ============================================
            // AGREGAR BOTÓN DE MODIFICAR A LA INTERFAZ
            // ============================================

            // ============================================
            // INICIALIZAR
            // ============================================
            // Ejecutar cuando el DOM esté listo
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', function () {
                    //   setTimeout(agregarBotonModificarCargar, 2000);
                });
            } else {
                // setTimeout(agregarBotonModificarCargar, 2000);
            }

            // También agregar cuando la ventana termine de cargar
            window.addEventListener('load', function () {
                // setTimeout(agregarBotonModificarCargar, 1000);
            });

            // ============================================
            // FUNCIÓN PARA CONSULTAR REGISTRO EN VENTANA NUEVA
            // ============================================
            async function consultarRegistroVentanaNueva() {
                try {
                    // Crear modal para ingresar fechas
                    const modal = document.createElement('div');
                    modal.className = 'modal no-print';
                    modal.style.display = 'flex';

                    modal.innerHTML = `
            <div class="modal-content" style="max-width: 450px;">
                <h3>🔍 Consultar Registro - Ventana Nueva</h3>
                
                <div style="background: #e7f3ff; padding: 12px; border-radius: 8px; margin-bottom: 20px;">
                    <strong>📋 Instrucciones:</strong>
                    <ul style="margin: 8px 0 0 20px; color: #0066cc;">
                        <li>Selecciona la fecha de inicio y fecha final</li>
                        <li>Se buscará el registro guardado en Supabase</li>
                        <li>Se abrirá una ventana NUEVA con la pizarra en modo lectura</li>
                    </ul>
                </div>
                
                <div class="input-group" style="margin-bottom: 15px;">
                    <label>📅 Fecha Inicial</label>
                    <input type="date" id="consultaVentanaFechaInicio" value="${document.getElementById('fechaInicio').value}">
                </div>

                <div class="input-group" style="margin-bottom: 20px;">
                    <label>🎯 Fecha Final</label>
                    <input type="date" id="consultaVentanaFechaFin" value="${document.getElementById('fechaFin').value}">
                </div>
                
                <div class="modal-buttons">
                    <button onclick="buscarYAbrirVentana()" class="btn-primary" style="flex: 2;">
                        🔍 Buscar y Abrir en Nueva Ventana
                    </button>
                    <button onclick="cerrarModalConsultarVentana()" class="btn-secondary" style="flex: 1;">
                        Cancelar
                    </button>
                </div>
                
                <div id="resultadoConsultarVentana" style="margin-top: 20px;"></div>
            </div>
        `;

                    document.body.appendChild(modal);

                    // Función para cerrar modal
                    window.cerrarModalConsultarVentana = function () {
                        document.body.removeChild(modal);
                    };

                    // Cerrar al hacer clic fuera
                    modal.addEventListener('click', function (e) {
                        if (e.target === this) {
                            cerrarModalConsultarVentana();
                        }
                    });

                } catch (error) {
                    console.error("Error en consultarRegistroVentanaNueva:", error);
                    mostrarMensaje('❌ Error: ' + error.message);
                }
            }

            // ============================================
            // BUSCAR Y ABRIR EN VENTANA NUEVA
            // ============================================
            // ============================================
            // FUNCIÓN CORREGIDA: BUSCAR Y ABRIR VENTANA
            // ============================================
            // ============================================
            // BUSCAR Y ABRIR VENTANA - VERSIÓN PARA MÚLTIPLES PIZARRAS
            // ============================================
            async function buscarYAbrirVentana() {
                const fechaInicio = document.getElementById('consultaVentanaFechaInicio').value;
                const fechaFin = document.getElementById('consultaVentanaFechaFin').value;

                if (!fechaInicio || !fechaFin) {
                    mostrarMensaje('❌ Debes seleccionar ambas fechas');
                    return;
                }

                // Generar ID en formato YYYYMMDD-YYYYMMDD
                const idBuscar = `${fechaInicio.replace(/-/g, '')}-${fechaFin.replace(/-/g, '')}`;

                const resultadosDiv = document.getElementById('resultadoConsultarVentana');
                resultadosDiv.innerHTML = `<div style="text-align: center; padding: 15px;">🔍 Buscando registro: ${idBuscar}...</div>`;

                try {
                    // Buscar en Supabase por ID EXACTO (las fechas que el usuario seleccionó)
                    const { data, error } = await supabaseClient
                        .from('pizarra_datos')
                        .select('*')
                        .eq('id', idBuscar)
                        .order('updated_at', { ascending: false });

                    if (error) throw error;

                    // ============================================
                    // VALIDACIÓN: El registro DEBE existir con ESE ID exacto
                    // ============================================
                    if (!data || data.length === 0) {
                        resultadosDiv.innerHTML = `
                <div style="background: #fff3cd; padding: 15px; border-radius: 6px; color: #856404; text-align: center;">
                    <p style="font-size: 1.1em; margin-bottom: 10px;">📭 No hay pizarra guardada para:</p>
                    <p style="font-size: 1.3em; font-weight: bold; margin: 15px 0; color: #856404;">
                        ${fechaInicio} al ${fechaFin}
                    </p>
                    <p style="margin-top: 10px; font-size: 0.95em;">
                        ID buscado: <strong style="background: #fff3cd; padding: 4px 8px;">${idBuscar}</strong>
                    </p>
                    <hr style="margin: 20px 0; border-top: 1px solid #ffd8a8;">
                    <p style="color: #856404;">💡 Las pizarras disponibles son SOLO las que has guardado con el botón <strong>"Guardar Pizarra"</strong></p>
                    <button onclick="cerrarModalConsultarVentana()" class="btn-secondary" style="margin-top: 15px; padding: 10px 25px;">
                        Cerrar
                    </button>
                </div>
            `;
                        mostrarMensaje(`❌ No hay pizarra para ${fechaInicio} al ${fechaFin}`);
                        return;
                    }

                    // Tomar el registro más reciente (por si hay múltiples versiones)
                    const registro = data[0];

                    // Parsear los datos
                    let datosRegistro;
                    try {
                        datosRegistro = typeof registro.data === 'string' ? JSON.parse(registro.data) : registro.data;
                    } catch (e) {
                        throw new Error('El formato de datos del registro no es válido');
                    }

                    // ============================================
                    // ✅ CONSTRUIR ESTADO EXACTO - SIN MODIFICAR NADA
                    // ============================================
                    const estadoPizarra = {
                        // TODO lo que se guardó en Supabase, TAL CUAL
                        secuenciaCompleta: datosRegistro.secuenciaCompleta || [],
                        numerosEliminados: datosRegistro.numerosEliminados || [],
                        numerosNuevos: datosRegistro.numerosNuevos || [],
                        numerosResaltados: datosRegistro.numerosResaltados || {},
                        intercambios: datosRegistro.intercambios || {},
                        indiceInicioGlobal: datosRegistro.indiceInicioGlobal || 0,

                        // ✅ USAR LAS FECHAS DEL REGISTRO (son las mismas del ID)
                        fechaInicio: datosRegistro.fechaInicio || fechaInicio,
                        fechaFin: datosRegistro.fechaFin || fechaFin,

                        // ✅ USAR LOS DÍAS DEL REGISTRO
                        totalDiasMostrar: datosRegistro.totalDiasMostrar || 7,

                        // Valores de inicio y fin
                        numeroInicioValor: datosRegistro.numeroInicioValor || datosRegistro.secuenciaCompleta?.[0] || '',
                        numeroFinValor: datosRegistro.numeroFinValor || '',

                        // Metadatos
                        esCopia: true,
                        modoLectura: true,
                        metadata: {
                            consultado: new Date().toISOString(),
                            idOriginal: registro.id,
                            fechaGuardado: datosRegistro.fechaInicio,
                            fechaSolicitada: fechaInicio,
                            version: registro.updated_at
                        }
                    };

                    // ============================================
                    // MOSTRAR INFO DE LA PIZARRA ENCONTRADA
                    // ============================================
                    resultadosDiv.innerHTML = `
            <div style="background: #d4edda; padding: 15px; border-radius: 6px; color: #155724;">
                <p style="font-size: 1.2em; margin-bottom: 15px;">✅ Pizarra encontrada</p>
                
                <div style="background: #e7f3ff; padding: 15px; border-radius: 6px; margin: 10px 0; color: #004085;">
                    <p style="font-size: 1.1em; margin-bottom: 10px;"><strong>📅 Rango consultado:</strong></p>
                    <p style="font-size: 1.2em; font-weight: bold;">${fechaInicio} al ${fechaFin}</p>
                </div>
                
                <div style="background: #f8f9fa; padding: 15px; border-radius: 6px; margin: 10px 0;">
                    <p><strong>🆔 ID:</strong> ${registro.id}</p>
                    <p><strong>🕐 Última actualización:</strong> ${registro.updated_at ? new Date(registro.updated_at).toLocaleString('es-ES') : 'N/A'}</p>
                    <p><strong>🚀 Número de inicio:</strong> ${estadoPizarra.numeroInicioValor}</p>
                    <p><strong>🎯 Número final:</strong> ${estadoPizarra.numeroFinValor}</p>
                    <p><strong>📊 Total de números:</strong> ${estadoPizarra.secuenciaCompleta.length}</p>
                    <p><strong>🗑️ Eliminados:</strong> ${estadoPizarra.numerosEliminados.length}</p>
                    <p><strong>🔄 Intercambios:</strong> ${Object.keys(estadoPizarra.intercambios).length}</p>
                </div>
                
                <div style="display: flex; gap: 10px; margin-top: 20px;">
                    <button onclick="abrirVentanaConsulta('${btoa(JSON.stringify(estadoPizarra))}')" 
                            class="btn-success" style="flex: 2; padding: 12px 15px; font-size: 1.1em;">
                        🖥️ Ver Pizarra Guardada
                    </button>
                    <button onclick="cerrarModalConsultarVentana()" class="btn-secondary" style="flex: 1; padding: 12px 15px;">
                        Cerrar
                    </button>
                </div>
            </div>
        `;

                } catch (error) {
                    console.error("Error en buscarYAbrirVentana:", error);
                    resultadosDiv.innerHTML = `
            <div style="background: #f8d7da; padding: 15px; border-radius: 6px; color: #721c24;">
                <p style="font-size: 1.1em; margin-bottom: 10px;">❌ Error al consultar</p>
                <p>${error.message}</p>
                <button onclick="cerrarModalConsultarVentana()" class="btn-secondary" style="margin-top: 15px;">
                    Cerrar
                </button>
            </div>
        `;
                }
            }// ============================================
            // ABRIR VENTANA DE CONSULTA
            // ============================================
            // ============================================
            // ABRIR VENTANA DE CONSULTA - VERSIÓN PARA NETLIFY
            // ============================================
            function abrirVentanaConsulta(datosCodificados) {
                // Si recibimos el string directamente
                let codigo = datosCodificados;

                // Si recibimos un objeto, lo codificamos
                if (typeof datosCodificados === 'object') {
                    codigo = btoa(JSON.stringify(datosCodificados));
                }

                // ✅ SOLUCIÓN CLAVE: Usar URL ABSOLUTA de Netlify
                // Esto detecta automáticamente el dominio donde está alojado
                const urlBase = window.location.origin + window.location.pathname;

                // Asegurar que no tenga doble slash
                const urlVentana = urlBase.endsWith('/')
                    ? `${urlBase}?vista=${codigo}`
                    : `${urlBase}?vista=${codigo}`;

                console.log("📌 Abriendo URL:", urlVentana);

                // Abrir en nueva ventana/pestaña
                const ventana = window.open(urlVentana, '_blank');

                if (ventana) {
                    mostrarMensaje('✅ Ventana de consulta abierta');
                    cerrarModalConsultarVentana();
                } else {
                    // Si el navegador bloquea ventanas emergentes
                    mostrarModalBloqueo(urlVentana);
                }
            }

            // Función auxiliar para mostrar modal si hay bloqueo
            function mostrarModalBloqueo(url) {
                const modalBloqueo = document.createElement('div');
                modalBloqueo.className = 'modal no-print';
                modalBloqueo.style.display = 'flex';
                modalBloqueo.innerHTML = `
        <div class="modal-content" style="max-width: 500px;">
            <h3>⚠️ Ventana Bloqueada</h3>
            <p style="margin: 20px 0;">El navegador bloqueó la apertura de la ventana.</p>
            <p style="margin-bottom: 20px;">Haz clic en el enlace directamente:</p>
            <div style="background: #f8f9fa; padding: 10px; border-radius: 8px; margin-bottom: 20px;">
                <a href="${url}" target="_blank" style="word-break: break-all; color: #007bff;">${url}</a>
            </div>
            <div class="modal-buttons">
                <button onclick="copiarAlPortapapeles('${url}')" class="btn-primary">📋 Copiar URL</button>
                <button onclick="this.closest('.modal').remove()" class="btn-secondary">Cerrar</button>
            </div>
        </div>
    `;
                document.body.appendChild(modalBloqueo);
            }

            // ============================================
            // AGREGAR BOTÓN DE CONSULTAR VENTANA NUEVA
            // ============================================

            // ============================================
            // INICIALIZAR
            // ============================================
            // Ejecutar cuando el DOM esté listo
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', function () {
                    // setTimeout(agregarBotonConsultarVentana, 2500);
                });
            } else {
                //setTimeout(agregarBotonConsultarVentana, 2500);
            }

            // También agregar cuando la ventana termine de cargar
            window.addEventListener('load', function () {
                // setTimeout(agregarBotonConsultarVentana, 1500);
            });

            // ============================================
            // FUNCIÓN NUEVA: consultaFinalPizarra (IDÉNTICA A modificarCargarRegistro)
            // ============================================
            async function consultaFinalPizarra() {
                try {
                    // Crear modal para ingresar fechas (EXACTAMENTE IGUAL)
                    const modal = document.createElement('div');
                    modal.className = 'modal no-print';
                    modal.style.display = 'flex';

                    modal.innerHTML = `
            <div class="modal-content" style="max-width: 450px;">
                <h3>🔍 Consulta Final - Pizarra</h3>
                
                <div style="background: #e7f3ff; padding: 12px; border-radius: 8px; margin-bottom: 20px;">
                    <strong>📋 Instrucciones:</strong>
                    <ul style="margin: 8px 0 0 20px; color: #0066cc;">
                        <li>Selecciona la fecha de inicio y fecha final</li>
                        <li>Se buscará el registro guardado en Supabase</li>
                        <li>La pizarra actual se reemplazará con ese registro</li>
                    </ul>
                </div>
                
                <div class="input-group" style="margin-bottom: 15px;">
                    <label>📅 Fecha Inicial</label>
                    <input type="date" id="consultaFinalFechaInicio" value="${document.getElementById('fechaInicio').value}">
                </div>

                <div class="input-group" style="margin-bottom: 20px;">
                    <label>🎯 Fecha Final</label>
                    <input type="date" id="consultaFinalFechaFin" value="${document.getElementById('fechaFin').value}">
                </div>
                
                <div class="modal-buttons">
                    <button onclick="buscarYcargarConsultaFinal()" class="btn-success" style="flex: 2;">
                        🔍 Buscar y Cargar
                    </button>
                    <button onclick="cerrarModalConsultaFinal()" class="btn-secondary" style="flex: 1;">
                        Cancelar
                    </button>
                </div>
                
                <div id="resultadoConsultaFinal" style="margin-top: 20px;"></div>
            </div>
        `;

                    document.body.appendChild(modal);

                    // Función para cerrar modal
                    window.cerrarModalConsultaFinal = function () {
                        document.body.removeChild(modal);
                    };

                    // Cerrar al hacer clic fuera
                    modal.addEventListener('click', function (e) {
                        if (e.target === this) {
                            cerrarModalConsultaFinal();
                        }
                    });

                } catch (error) {
                    console.error("Error en consultaFinalPizarra:", error);
                    mostrarMensaje('❌ Error: ' + error.message);
                }
            }

            // ============================================
            // BUSCAR Y CARGAR CONSULTA FINAL (IDÉNTICA A buscarYCargarRegistroAhora)
            // ============================================
            async function buscarYcargarConsultaFinal() {
                const fechaInicio = document.getElementById('consultaFinalFechaInicio').value;
                const fechaFin = document.getElementById('consultaFinalFechaFin').value;

                if (!fechaInicio || !fechaFin) {
                    mostrarMensaje('❌ Debes seleccionar ambas fechas');
                    return;
                }

                // Generar ID en formato YYYYMMDD-YYYYMMDD
                const idBuscar = `${fechaInicio.replace(/-/g, '')}-${fechaFin.replace(/-/g, '')}`;

                const resultadosDiv = document.getElementById('resultadoConsultaFinal');
                resultadosDiv.innerHTML = `<div style="text-align: center; padding: 15px;">🔍 Buscando registro: ${idBuscar}...</div>`;

                try {
                    mostrarMensaje(`🔍 Buscando registro: ${idBuscar}`);

                    // Buscar en Supabase por ID exacto
                    const { data, error } = await supabaseClient
                        .from('pizarra_datos')
                        .select('*')
                        .eq('id', idBuscar);

                    if (error) throw error;

                    if (!data || data.length === 0) {
                        resultadosDiv.innerHTML = `
                <div style="background: #fff3cd; padding: 15px; border-radius: 6px; color: #856404; text-align: center;">
                    <p style="font-size: 1.1em; margin-bottom: 10px;">📭 No se encontró registro para:</p>
                    <p><strong>${fechaInicio} al ${fechaFin}</strong></p>
                    <p style="margin-top: 10px; font-size: 0.9em;">ID buscado: ${idBuscar}</p>
                    <button onclick="cerrarModalConsultaFinal()" class="btn-secondary" style="margin-top: 15px;">
                        Cerrar
                    </button>
                </div>
            `;
                        mostrarMensaje(`❌ No hay registro para ${fechaInicio} al ${fechaFin}`);
                        return;
                    }

                    // Tomar el registro más reciente
                    const registro = data.sort((a, b) =>
                        new Date(b.updated_at || 0) - new Date(a.updated_at || 0)
                    )[0];

                    // Parsear los datos
                    let datosRegistro;
                    try {
                        datosRegistro = typeof registro.data === 'string' ? JSON.parse(registro.data) : registro.data;
                    } catch (e) {
                        throw new Error('El formato de datos del registro no es válido');
                    }

                    // ============================================
                    // EXTRAER FECHAS DEL ID (igual que en Modificar Cargar)
                    // ============================================
                    const [fechaInicioId, fechaFinId] = idBuscar.split('-');
                    const fechaInicioForzada = `${fechaInicioId.substring(0, 4)}-${fechaInicioId.substring(4, 6)}-${fechaInicioId.substring(6, 8)}`;
                    const fechaFinForzada = `${fechaFinId.substring(0, 4)}-${fechaFinId.substring(4, 6)}-${fechaFinId.substring(6, 8)}`;

                    // Calcular días totales
                    const d1 = new Date(fechaInicioForzada + 'T00:00:00');
                    const d2 = new Date(fechaFinForzada + 'T00:00:00');
                    const totalDiasCalculado = Math.ceil(Math.abs(d2 - d1) / (1000 * 60 * 60 * 24)) + 1;

                    // ============================================
                    // CONSTRUIR ESTADO EXACTO (igual que Modificar Cargar)
                    // ============================================
                    const estadoPizarra = {
                        secuenciaCompleta: datosRegistro.secuenciaCompleta || [],
                        numerosEliminados: datosRegistro.numerosEliminados || [],
                        numerosNuevos: datosRegistro.numerosNuevos || [],
                        numerosResaltados: datosRegistro.numerosResaltados || {},
                        intercambios: datosRegistro.intercambios || {},
                        indiceInicioGlobal: datosRegistro.indiceInicioGlobal || 0,

                        // ✅ FORZAR FECHAS DESDE EL ID
                        fechaInicio: fechaInicioForzada,
                        fechaFin: fechaFinForzada,

                        // ✅ FORZAR DÍAS CALCULADOS
                        totalDiasMostrar: totalDiasCalculado,

                        // Valores de inicio y fin
                        numeroInicioValor: datosRegistro.numeroInicioValor || datosRegistro.secuenciaCompleta?.[0] || '',
                        numeroFinValor: datosRegistro.numeroFinValor || '',

                        // Metadatos
                        esCopia: true,
                        modoLectura: true
                    };

                    // MOSTRAR CONFIRMACIÓN (IGUAL QUE MODIFICAR CARGAR)
                    // (Ya tenemos 'registro' definido arriba)

                    resultadosDiv.innerHTML = `
            <div style="background: #d4edda; padding: 15px; border-radius: 6px; color: #155724;">
                <p style="font-size: 1.1em; margin-bottom: 10px;">✅ Registro encontrado</p>
                <p><strong>ID:</strong> ${registro.id}</p>
                <div style="display: flex; gap: 10px; margin-top: 15px;">
                    <button onclick="cargarConsultaFinalEnPizarra('${registro.id}')" class="btn-success" style="flex: 2;">
                        ✅ Sí, Cargar Ahora
                    </button>
                    <button onclick="cerrarModalConsultaFinal()" class="btn-secondary" style="flex: 1;">
                        Cancelar
                    </button>
                </div>
            </div>
        `;
                } catch (error) {
                    resultadosDiv.innerHTML = `<div style="background: #f8d7da; padding: 15px; border-radius: 6px; color: #721c24;">❌ Error: ${error.message}</div>`;
                }
            }

            // ============================================
            // CARGAR CONSULTA FINAL EN PIZARRA
            // ============================================
            async function cargarConsultaFinalEnPizarra(idRegistro) {
                if (!confirm('⚠️ ¿Estás seguro?\n\nEsta acción REEMPLAZARÁ toda la pizarra actual.')) {
                    return;
                }

                try {
                    mostrarMensaje('🔄 Cargando registro en la pizarra...');

                    const { data, error } = await supabaseClient
                        .from('pizarra_datos')
                        .select('*')
                        .eq('id', idRegistro)
                        .single();

                    if (error) throw error;
                    if (!data) throw new Error("No se encontró el registro");

                    const datosRegistro = typeof data.data === 'string' ? JSON.parse(data.data) : data.data;

                    aplicarDatosPizarra(datosRegistro, idRegistro);

                    if (typeof cerrarModalConsultaFinal === 'function') cerrarModalConsultaFinal();
                    mostrarMensaje(`✅ Registro cargado correctamente`);

                } catch (error) {
                    console.error("Error en cargarConsultaFinalEnPizarra:", error);
                    mostrarMensaje('❌ Error: ' + error.message);
                }
            }



            // ============================================
            // AGREGAR BOTÓN DE CONSULTA FINAL
            // ============================================


            // ============================================
            // INICIALIZAR BOTÓN CONSULTA FINAL
            // ============================================
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', function () {
                    //setTimeout(agregarBotonConsultaFinal, 2500);
                });
            } else {
                // setTimeout(agregarBotonConsultaFinal, 2500);
            }

            window.addEventListener('load', function () {
                // setTimeout(agregarBotonConsultaFinal, 1500);
            });

            // ============================================
            // CONTROLADOR ÚNICO DE BOTONES - EJECUCIÓN UNA SOLA VEZ
            // ============================================
            let botonesYaInicializados = false;

            function inicializarTodosLosBotones() {
                if (botonesYaInicializados) return;

                const botones = document.querySelector('.botones-accion');
                if (!botones) {
                    setTimeout(inicializarTodosLosBotones, 500);
                    return;
                }


                // Buscar el botón "Generar consulta" o usar el último como referencia
                const botonGenerarConsulta = Array.from(botones.querySelectorAll('button')).find(btn =>
                    btn.textContent.includes('Generar consulta')
                );

                // Usar el último botón como referencia si no encuentra "Generar consulta"
                const ultimoBoton = botones.lastElementChild;
                const referencia = botonGenerarConsulta || ultimoBoton;

                // Botón para configurar cantidad de unidades
                if (!document.getElementById('btnConfigUnidades')) {
                    const btnConfig = document.createElement('button');
                    btnConfig.id = 'btnConfigUnidades';
                    btnConfig.className = 'btn-info';
                    btnConfig.innerHTML = '🔢 Número de Unidades';
                    btnConfig.onclick = abrirModalUnidades;

                    // Buscar el botón de imprimir para insertar después de él
                    const btnImprimir = Array.from(botones.querySelectorAll('button')).find(btn =>
                        btn.getAttribute('onclick') && btn.getAttribute('onclick').includes('imprimirSecuencia')
                    );

                    if (btnImprimir && btnImprimir.nextSibling) {
                        botones.insertBefore(btnConfig, btnImprimir.nextSibling);
                    } else {
                        botones.appendChild(btnConfig);
                    }
                    console.log("✅ Botón 'Configurar Unidades' agregado después de Imprimir");
                }

                // Botón Modificar Cargar
                if (!document.getElementById('btnModificarCargar') && referencia) {
                    const btnModificar = document.createElement('button');
                    btnModificar.id = 'btnModificarCargar';
                    btnModificar.className = 'btn-warning';
                    btnModificar.innerHTML = '📂 Modificar Pizarra';
                    btnModificar.onclick = modificarCargarRegistro;

                    // Insertar después de la referencia
                    if (referencia.nextSibling) {
                        referencia.parentNode.insertBefore(btnModificar, referencia.nextSibling);
                    } else {
                        botones.appendChild(btnModificar);
                    }
                    console.log("✅ Botón 'Modificar Cargar' agregado");
                }

                // Botón Consulta Final
                if (!document.getElementById('btnConsultaFinal')) {
                    const btnConsultaFinal = document.createElement('button');
                    btnConsultaFinal.id = 'btnConsultaFinal';
                    btnConsultaFinal.className = 'btn-primary';
                    btnConsultaFinal.innerHTML = '🔍 Consultar Pizarra';
                    btnConsultaFinal.onclick = consultaFinalPizarra;

                    // Buscar el botón "Modificar Cargar" para insertar después
                    const btnModificarExistente = document.getElementById('btnModificarCargar');
                    if (btnModificarExistente && btnModificarExistente.nextSibling) {
                        btnModificarExistente.parentNode.insertBefore(btnConsultaFinal, btnModificarExistente.nextSibling);
                    } else if (referencia.nextSibling) {
                        referencia.parentNode.insertBefore(btnConsultaFinal, referencia.nextSibling);
                    } else {
                        botones.appendChild(btnConsultaFinal);
                    }
                    console.log("✅ Botón 'Consulta Final' agregado");
                }

                // ---- BOTÓN MODO MANTENIMIENTO ----
                if (!document.getElementById('btnModoMantenimiento')) {
                    const btnMant = document.createElement('button');
                    btnMant.id = 'btnModoMantenimiento';
                    btnMant.className = 'btn-danger';
                    btnMant.innerHTML = '🔧 Mantenimiento';
                    btnMant.onclick = abrirModalMantenimiento;
                    botones.appendChild(btnMant);
                    // Actualizar el ícono según el estado actual
                    verificarEstadoMantenimiento();
                    console.log("✅ Botón 'Mantenimiento' agregado");
                }

                // Botón para limpiar campos (opcional)
                if (!document.getElementById('btnLimpiarCampos')) {
                    const btnLimpiar = document.createElement('button');
                    btnLimpiar.id = 'btnLimpiarCampos';
                    btnLimpiar.className = 'btn-secondary';
                    btnLimpiar.innerHTML = '🧹 Limpiar Campos';
                    btnLimpiar.onclick = function () {
                        // Limpiar todos los inputs de resaltado
                        for (let i = 1; i <= 20; i++) {
                            const amarillo = document.getElementById('numeroAmarillo' + i);
                            const azul = document.getElementById('numeroAzul' + i);
                            const fecha = document.getElementById('fechaResaltar' + i);
                            if (amarillo) amarillo.value = '';
                            if (azul) azul.value = '';
                            if (fecha) {
                                const hoy = new Date();
                                fecha.value = formatDateForInput(hoy);
                            }
                        }
                        // Aplicar estilos iniciales
                        if (typeof aplicarEstiloCamposInicial === 'function') {
                            aplicarEstiloCamposInicial();
                        }
                        mostrarMensaje('🧹 Campos de resaltado limpiados');
                    };

                    // Agregar al final
                    botones.appendChild(btnLimpiar);
                    console.log("✅ Botón 'Limpiar Campos' agregado");
                }

                // Asegurar que el botón "Guardar en Supabase2" tenga su funcionalidad
                const btnGuardarSupabase = document.getElementById('btnGuardarSecuenciaSupabase');
                if (btnGuardarSupabase) {
                    btnGuardarSupabase.onclick = guardarSecuenciaEnSupabase;
                }

                // Ocultar los botones que no queremos mostrar
                const botonesAOcultar = [
                    'consultarSecuenciaHTML',
                    'btnConsultarVentana' // Por si acaso existe en el HTML original
                ];

                botonesAOcultar.forEach(id => {
                    const btn = document.getElementById(id);
                    if (btn) {
                        btn.style.display = 'none';
                    }
                });

                // También ocultar por texto de contenido (por si no tienen ID)
                const todosLosBotones = botones.querySelectorAll('button');
                todosLosBotones.forEach(btn => {
                    const texto = btn.textContent || '';
                    if (texto.includes('Consultar Resultado HTML') ||
                        texto.includes('Consultar Ventana')) {
                        btn.style.display = 'none';
                    }
                });

                botonesYaInicializados = true;
                console.log("🎯 Botones inicializados correctamente (sin los botones no deseados)");
            }
            // ============================================
            // INICIALIZACIÓN ÚNICA - SOLO UNA VEZ
            // ============================================
            // Eliminar TODOS los setTimeout anteriores y reemplazar con esto:

            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', function () {
                    // Solo un setTimeout, con tiempo razonable
                    setTimeout(inicializarTodosLosBotones, 1000);
                });
            } else {
                setTimeout(inicializarTodosLosBotones, 1000);
            }

            // Respaldo por si algo falla, pero con control
            let respaldoEjecutado = false;
            window.addEventListener('load', function () {
                if (!botonesYaInicializados && !respaldoEjecutado) {
                    respaldoEjecutado = true;
                    setTimeout(inicializarTodosLosBotones, 500);
                }
            });

            // ============================================
            // MODO MANTENIMIENTO - CONSULTAP.HTML
            // ============================================
            const MANTENIMIENTO_ID = 'config_mantenimiento';

            async function verificarEstadoMantenimiento() {
                try {
                    const { data } = await supabaseClient
                        .from('pizarra_datos')
                        .select('data')
                        .eq('id', MANTENIMIENTO_ID)
                        .maybeSingle();

                    const activo = data?.data?.mantenimiento === true;
                    const btn = document.getElementById('btnModoMantenimiento');
                    if (btn) {
                        if (activo) {
                            btn.innerHTML = '🔧 Mantenimiento: ON';
                            btn.style.background = 'linear-gradient(135deg, #e74c3c, #c0392b)';
                            btn.style.boxShadow = '0 0 10px rgba(231,76,60,0.5)';
                        } else {
                            btn.innerHTML = '🔧 Mantenimiento';
                            btn.style.background = '';
                            btn.style.boxShadow = '';
                        }
                    }
                } catch (e) {
                    console.error("Error verificando mantenimiento:", e);
                }
            }

            function abrirModalMantenimiento() {
                const modal = document.createElement('div');
                modal.className = 'modal no-print';
                modal.id = 'modalMantenimiento';
                modal.style.display = 'flex';
                modal.innerHTML = `
                    <div class="modal-content" style="max-width: 420px; border-radius: 16px; text-align: center; box-shadow: 0 20px 40px rgba(0,0,0,0.15);">
                        <div style="font-size: 3em; margin-bottom: 10px;">🔧</div>
                        <h3 style="color: #2c3e50; margin-bottom: 10px;">Modo Mantenimiento</h3>
                        <p style="color: #636e72; font-size: 0.95em; margin-bottom: 25px;">
                            ¿Deseas activar o desactivar el modo de mantenimiento para la 
                            <strong>Página Consulta Controladores</strong>?
                        </p>
                        <div style="background: #fff3cd; border: 1px solid #ffc107; border-radius: 8px; padding: 12px; margin-bottom: 20px; text-align: left;">
                            <p style="margin: 0; font-size: 0.85em; color: #856404;">
                                <strong>⚠️ Si activas el mantenimiento:</strong><br>
                                Los controladores verán únicamente el mensaje <em>"Página en Mantenimiento"</em>.
                            </p>
                        </div>
                        <div style="display: flex; gap: 10px;">
                            <button onclick="setMantenimiento(true)" class="btn-danger" style="flex: 1; padding: 12px;">
                                ✅ Sí, Activar
                            </button>
                            <button onclick="setMantenimiento(false)" class="btn-success" style="flex: 1; padding: 12px;">
                                ❌ No, Desactivar
                            </button>
                            <button onclick="cerrarModalMantenimiento()" class="btn-secondary" style="flex: 1; padding: 12px;">
                                Cancelar
                            </button>
                        </div>
                    </div>
                `;
                document.body.appendChild(modal);
                window.cerrarModalMantenimiento = function () {
                    document.body.removeChild(modal);
                };
            }

            async function setMantenimiento(activar) {
                try {
                    mostrarMensaje(`⏳ ${activar ? 'Activando' : 'Desactivando'} modo mantenimiento...`);

                    const payload = {
                        id: MANTENIMIENTO_ID,
                        data: { mantenimiento: activar },
                        updated_at: new Date().toISOString()
                    };

                    // Upsert: inserta si no existe, actualiza si existe
                    const { error } = await supabaseClient
                        .from('pizarra_datos')
                        .upsert([payload]);

                    if (error) throw error;

                    mostrarMensaje(activar
                        ? '🔧 Mantenimiento ACTIVADO. Consultap.html muestra aviso.'
                        : '✅ Mantenimiento DESACTIVADO. Consultap.html disponible.'
                    );
                    cerrarModalMantenimiento();
                    verificarEstadoMantenimiento();
                } catch (err) {
                    console.error("Error al cambiar mantenimiento:", err);
                    mostrarMensaje('❌ Error al cambiar el modo de mantenimiento.');
                }
            }

            // --- NUEVA FUNCIÓN: Gestión de Status de Unidad (Pizarra Santa Rosa) ---
            function abrirModalGestionStatusUnidad() {
                const modal = document.createElement('div');
                modal.className = 'modal no-print';
                modal.id = 'modalGestionStatusUnidad';
                modal.style.display = 'flex';
                modal.style.zIndex = '10005'; // Por encima del modal de Santa Rosa

                let optionsHTML = '';
                const statuses = [
                    { id: 'habilitada', label: '✅ Unidad Habilitada (Original)', color: '#28a745' },
                    { id: 'inhabilitada', label: '🚫 Unidad Inhabilitada (Rojo)', color: '#dc3545' },
                    { id: 'no_santa_rosa', label: '🔘 No trabaja para Santa Rosa (Gris)', color: '#555' }
                ];

                statuses.forEach(s => {
                    optionsHTML += `<option value="${s.id}">${s.label}</option>`;
                });

                modal.innerHTML = `
                    <div class="modal-content" style="max-width: 400px; border-radius: 12px; box-shadow: 0 15px 35px rgba(0,0,0,0.2);">
                        <h3 style="margin-bottom: 20px; color: #2c3e50; text-align: center;">⚙️ Estado de Unidad</h3>
                        <div class="input-group" style="margin-bottom: 15px;">
                            <label style="font-weight: bold; color: #2c3e50;">Número de Unidad:</label>
                            <input type="number" id="statusUnidadNumero" placeholder="Ej: 105" style="width: 100%; padding: 10px; border: 1px solid #cbd5e0; border-radius: 6px;">
                        </div>
                        <div class="input-group" style="margin-bottom: 20px;">
                            <label style="font-weight: bold; color: #2c3e50;">Seleccionar Estado:</label>
                            <select id="statusUnidadSelect" style="width: 100%; padding: 10px; border: 1px solid #cbd5e0; border-radius: 6px;">
                                ${optionsHTML}
                            </select>
                        </div>
                        <div class="modal-buttons" style="display: flex; gap: 10px;">
                            <button onclick="guardarStatusUnidad()" class="btn-success" style="flex: 1;">💾 Guardar</button>
                            <button onclick="document.body.removeChild(this.closest('.modal'))" class="btn-secondary" style="flex: 1;">Cancelar</button>
                        </div>
                    </div>
                `;

                document.body.appendChild(modal);

                window.guardarStatusUnidad = async function () {
                    const num = parseInt(document.getElementById('statusUnidadNumero').value);
                    const status = document.getElementById('statusUnidadSelect').value;

                    if (isNaN(num) || num <= 0) {
                        mostrarMensaje('❌ Por favor ingresa un número de unidad válido');
                        return;
                    }

                    if (status === 'habilitada') {
                        delete db_unidades_status[num];
                    } else {
                        db_unidades_status[num] = status;
                    }

                    localStorage.setItem('db_unidades_status', JSON.stringify(db_unidades_status));

                    mostrarMensaje(`✅ Estado de unidad ${num} actualizado`);

                    // Cerrar modal
                    document.body.removeChild(modal);

                    // Refrescar modal de Santa Rosa si está abierto
                    if (document.getElementById('modalPizarraSantaRosa')) {
                        abrirModalPizarraSantaRosa();
                    }

                    // Guardar en Supabase (En la pizarra actual Y en el registro global para otras pizarras)
                    guardarEstadoTotal();

                    async function guardarStatusGlobal() {
                        try {
                            await supabaseClient
                                .from('pizarra_datos')
                                .upsert({
                                    id: 'global_unidades_status',
                                    data: JSON.stringify(db_unidades_status),
                                    updated_at: new Date().toISOString()
                                });
                        } catch (e) { console.error("Error guardando status global:", e); }
                    }
                    guardarStatusGlobal();
                };
            }

            // --- SISTEMA DE RENDERIZADO SANTA ROSA OPTIMIZADO ---

            // 1. Función de renderizado pura (Genera el HTML)
            function generarTablasSantaRosa(dataObj, titulo, esHistorial) {
                const parseLocal = (str) => {
                    if (str instanceof Date) return str;
                    const [y, m, d] = str.split('-').map(Number);
                    return new Date(y, m - 1, d, 12, 0, 0);
                };

                const fInicio = parseLocal(dataObj?.fechaInicio || window.fechaInicio);
                const fFin = parseLocal(dataObj?.fechaFin || window.fechaFin);
                
                const resaltar = dataObj?.numerosResaltados || dataObj?.resaltados || {};
                const intercambios = dataObj?.intercambios || dataObj?.db_intercambios || {};
                const statusUnidades = db_unidades_status || {};

                // Base de secuencia
                let sec = [...(dataObj?.secuenciaCompleta || window.secuenciaCompleta || [])];
                
                // IMPORTANTE: Incluir unidades que tengan resaltados aunque no estén en la secuencia maestra
                const diffTime = Math.abs(fFin - fInicio);
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
                
                let fCheck = new Date(fInicio);
                for (let i = 0; i < diffDays; i++) {
                    const key = `${fCheck.getFullYear()}-${(fCheck.getMonth() + 1).toString().padStart(2, '0')}-${fCheck.getDate().toString().padStart(2, '0')}`;
                    if (resaltar[key]) {
                        Object.keys(resaltar[key]).forEach(num => {
                            const n = parseInt(num);
                            if (!sec.includes(n)) sec.push(n);
                        });
                    }
                    fCheck.setDate(fCheck.getDate() + 1);
                }
                
                sec.sort((a, b) => a - b);

                const unidadesManana = new Set();
                const unidadesTarde = new Set();

                for (let n of sec) {
                    let fCur = new Date(fInicio);
                    for (let i = 0; i < diffDays; i++) {
                        const y0 = fCur.getFullYear();
                        const m0 = (fCur.getMonth() + 1).toString().padStart(2, '0');
                        const d0 = fCur.getDate().toString().padStart(2, '0');
                        const fechaKey = `${y0}-${m0}-${d0}`;

                        let numCheck = n;
                        // Verificar si 'n' fue reemplazado por otro en este día
                        if (intercambios[fechaKey]) {
                            if (intercambios[fechaKey][n]) numCheck = intercambios[fechaKey][n].reemplazo;
                            else if (intercambios[fechaKey].original === n) numCheck = intercambios[fechaKey].reemplazo;
                        }

                        // También verificar el caso inverso: si 'n' es el reemplazo de alguien más
                        // para que el resaltado se aplique a la unidad que REALMENTE está trabajando
                        let estaResaltado = false;
                        if (resaltar[fechaKey]) {
                             if (resaltar[fechaKey][numCheck]) {
                                 if (resaltar[fechaKey][numCheck] === 'azul') unidadesManana.add(n);
                                 if (resaltar[fechaKey][numCheck] === 'amarillo') unidadesTarde.add(n);
                                 estaResaltado = true;
                             }
                             // Búsqueda inversa: ¿es 'n' un reemplazo de alguien que no está resaltado? 
                             // O mejor dicho, si el usuario resaltó 'n' directamente pero 'n' no es 'numCheck'
                             // (esto ocurre si 'n' entró como swap)
                             if (!estaResaltado && resaltar[fechaKey][n]) {
                                 if (resaltar[fechaKey][n] === 'azul') unidadesManana.add(n);
                                 if (resaltar[fechaKey][n] === 'amarillo') unidadesTarde.add(n);
                             }
                        }

                        fCur.setDate(fCur.getDate() + 1);
                    }
                }

                let html = `<div style="margin-bottom: 25px;">
                                <h4 style="background: ${esHistorial ? '#6c757d' : '#007bff'}; color: white; padding: 8px 15px; border-radius: 6px; margin-bottom: 10px; font-size: 0.9em; display: flex; justify-content: space-between;">
                                    <span>${titulo}</span>
                                    <small style="opacity: 0.8">${dataObj.fechaInicio} al ${dataObj.fechaFin}</small>
                                </h4>
                                <div style="display: flex; flex-wrap: wrap; gap: 10px; justify-content: flex-start;">`;

                const chunks = [];
                for (let i = 0; i < sec.length; i += 20) chunks.push(sec.slice(i, i + 20));

                for (let chunk of chunks) {
                    html += `<table style="border-collapse: separate; border-spacing: 2px; background: white; border-radius: 6px; border: 1px solid #dee2e6; font-size: 0.8em;">
                                <thead><tr><th style="padding: 2px 8px; background: #f8f9fa;">M</th><th style="padding: 2px 8px; background: #f8f9fa;">T</th></tr></thead>
                                <tbody>`;
                    for (let num of chunk) {
                        let sM = 'background: #f8f9fa; color: #adb5bd;'; let sT = 'background: #f8f9fa; color: #adb5bd;';
                        if (unidadesManana.has(num)) sM = 'background: #007bff; color: white; font-weight: bold;';
                        if (unidadesTarde.has(num)) sT = 'background: #ffc107; color: #000; font-weight: bold;';

                        const st = statusUnidades[num];
                        if (st === 'inhabilitada') sM = sT = 'background: #dc3545 !important; color: white !important;';
                        else if (st === 'no_santa_rosa') sM = sT = 'background: #555 !important; color: white !important;';

                        // MEJORA: Unidades clickeables para ver detalle
                        html += `<tr><td style="padding: 2px 10px; border-radius: 3px; cursor: pointer; ${sM}" title="Click para ver detalle" onclick="detallarTrabajoUnidad(${num})">${num}</td><td style="padding: 2px 10px; border-radius: 3px; cursor: pointer; ${sT}" title="Click para ver detalle" onclick="detallarTrabajoUnidad(${num})">${num}</td></tr>`;
                    }
                    html += `</tbody></table>`;
                }
                html += `</div></div>`;
                return html;
            }

            // Nueva función para mostrar el detalle de trabajo de una unidad
            function detallarTrabajoUnidad(numero) {
                const resultados = buscarNumeroEnSecuencia(numero);
                if (!resultados || resultados.length === 0) {
                    mostrarMensaje(`ℹ️ La unidad ${numero} no tiene asignaciones en el rango seleccionado.`);
                    return;
                }

                const modal = document.getElementById('modalBuscar');
                const contenido = document.getElementById('resultadoBusqueda');
                const tituloModal = modal.querySelector('h3');
                const botonesNormales = modal.querySelector('.modal-buttons');

                if (modal && contenido) {
                    // Guardar estado original para restaurar al cerrar
                    if (!modal.dataset.originalTitle) modal.dataset.originalTitle = tituloModal.innerText;

                    tituloModal.innerText = `📋 Detalle de Unidad ${numero}`;
                    if (botonesNormales) botonesNormales.style.display = 'none';

                    let htmlContent = `
                        <div style="padding: 5px;">
                            <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #3182ce; padding-bottom: 10px; margin-bottom: 15px;">
                                <h3 style="color: #2c5282; margin: 0; font-size: 1.15em;">🚌 Unidad ${numero}</h3>
                                <span style="background: #ebf8ff; color: #3182ce; padding: 4px 12px; border-radius: 20px; font-size: 0.8em; font-weight: 700;">
                                    ${resultados.length} Asignaciones
                                </span>
                            </div>
                            <div style="display: grid; grid-template-columns: 1fr; gap: 8px; max-height: 380px; overflow-y: auto; padding-right: 5px;">
                    `;

                    resultados.forEach(res => {
                        const y = res.fecha.getFullYear();
                        const m = String(res.fecha.getMonth() + 1).padStart(2, '0');
                        const d = String(res.fecha.getDate()).padStart(2, '0');
                        const fechaKey = `${y}-${m}-${d}`;

                        let turnoLabel = "Rotación Normal";
                        let turnoStyle = "border-left: 4px solid #cbd5e0; background: #f7fafc;";
                        let icon = "🔄";

                        if (numerosResaltados[fechaKey] && numerosResaltados[fechaKey][numero]) {
                            const color = numerosResaltados[fechaKey][numero];
                            if (color === 'azul') {
                                turnoLabel = "Turno Mañana";
                                turnoStyle = "border-left: 4px solid #3182ce; background: #ebf8ff;";
                                icon = "☀️";
                            } else if (color === 'amarillo') {
                                turnoLabel = "Turno Tarde";
                                turnoStyle = "border-left: 4px solid #ecc94b; background: #fffdf2;";
                                icon = "🌤️";
                            }
                        }

                        const fechaFormateada = res.fecha.toLocaleDateString('es-ES', {
                            weekday: 'long',
                            day: '2-digit',
                            month: 'long'
                        });

                        htmlContent += `
                            <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px 15px; border-radius: 8px; ${turnoStyle} box-shadow: 0 1px 3px rgba(0,0,0,0.05);">
                                <div>
                                    <div style="font-weight: 700; color: #2d3748; text-transform: capitalize; font-size: 0.9em;">${fechaFormateada}</div>
                                    <div style="font-size: 0.75em; color: #718096;">Posición: ${res.posicion}</div>
                                </div>
                                <div style="text-align: right;">
                                    <div style="font-size: 0.7em; font-weight: 800; text-transform: uppercase; color: #4a5568;">${icon} ${turnoLabel}</div>
                                </div>
                            </div>
                        `;
                    });

                    htmlContent += `</div>
                            <div style="margin-top: 20px; text-align: center;">
                                <button onclick="cerrarDetalleUnidad()" class="btn-primary" style="padding: 10px 30px; font-size: 0.95em; width: auto; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">Cerrar Detalle</button>
                            </div>
                        </div>`;

                    contenido.innerHTML = htmlContent;
                    modal.style.zIndex = '3000'; // Súper z-index para estar siempre al frente
                    modal.style.display = 'flex';
                }
            }

            // Función para cerrar el detalle y restaurar el modal de búsqueda
            function cerrarDetalleUnidad() {
                const modal = document.getElementById('modalBuscar');
                if (modal) {
                    modal.style.display = 'none';
                    const tituloModal = modal.querySelector('h3');
                    const botonesNormales = modal.querySelector('.modal-buttons');
                    if (modal.dataset.originalTitle) tituloModal.innerText = modal.dataset.originalTitle;
                    if (botonesNormales) botonesNormales.style.display = 'flex';
                    modal.style.zIndex = '1000'; // Restaurar z-index normal
                }
            }

            // 2. Función para actualizar SOLO el contenido del modal (sin recrearlo)
            async function actualizarContenidoSantaRosa(sincronizarConDB = true) {
                const modal = document.getElementById('modalPizarraSantaRosa');
                if (!modal) return;

                const contenedor = modal.querySelector('#contenido-pizarra-santa-rosa');
                if (!contenedor) return;

                const selectTipo = document.getElementById('selectTipoAsignacion');
                const tipo = selectTipo ? selectTipo.value : 'actual';

                const fInicioISO = (typeof fechaInicio !== 'undefined' && fechaInicio.getFullYear) 
                    ? `${fechaInicio.getFullYear()}-${(fechaInicio.getMonth() + 1).toString().padStart(2, '0')}-${fechaInicio.getDate().toString().padStart(2, '0')}` 
                    : (fechaInicio || '');
                const fFinISO = (typeof fechaFin !== 'undefined' && fechaFin.getFullYear) 
                    ? `${fechaFin.getFullYear()}-${(fechaFin.getMonth() + 1).toString().padStart(2, '0')}-${fechaFin.getDate().toString().padStart(2, '0')}` 
                    : (fechaFin || '');

                let dataAMostrar = {
                    fechaInicio: fInicioISO,
                    fechaFin: fFinISO,
                    secuenciaCompleta: [...secuenciaCompleta],
                    numerosResaltados: JSON.parse(JSON.stringify(numerosResaltados)),
                    db_intercambios: JSON.parse(JSON.stringify(db_intercambios || {}))
                };

                let finalHTML = "";

                if (tipo === 'anterior') {
                    contenedor.innerHTML = '<div style="text-align: center; padding: 20px;">⏳ Buscando pizarra anterior...</div>';
                    try {
                        // Calcular el ID de la pizarra actualmente cargada para excluirla
                        const idPizarraActual = `${fInicioISO.replace(/-/g, '')}-${fFinISO.replace(/-/g, '')}`;

                        const { data } = await supabaseClient.from('pizarra_datos')
                            .select('id, data')
                            .neq('id', 'global_unidades_status')
                            .neq('id', 'mantenimiento_v1')
                            .neq('id', 'pizarra_actual')
                            .order('updated_at', { ascending: false });

                        // Filtrar por tipo fecha Y excluir la pizarra actualmente cargada
                        const filtered = (data || []).filter(reg => 
                            /^\d{8}-\d{8}$/.test(reg.id) && reg.id !== idPizarraActual
                        );

                        if (filtered && filtered.length > 0) {
                            const ref = typeof filtered[0].data === 'string' ? JSON.parse(filtered[0].data) : filtered[0].data;
                            finalHTML = generarTablasSantaRosa(ref, "📜 Asignaciones Anteriores", true);
                        } else {
                            finalHTML = '<div style="text-align: center; padding: 20px; color: #718096; font-style: italic;">❌ No se encontró una pizarra anterior válida (tipo Gestión Santa Rosa) en el historial.</div>';
                        }
                    } catch (e) {
                        console.warn("Error buscando anteriores:", e);
                        finalHTML = '<div style="text-align: center; padding: 20px; color: #dc3545;">❌ Error al cargar historial.</div>';
                    }
                } else {
                    // Si se solicita sincronizar, traemos lo último de Supabase
                    if (sincronizarConDB && fInicioISO && fFinISO) {
                        contenedor.innerHTML = '<div style="text-align: center; padding: 20px;">⏳ Sincronizando con base de datos...</div>';
                        
                        // Verificar si los resaltados locales pertenecen al rango de fechas ACTUAL
                        // Si los datos locales son de otra pizarra (fechas no coinciden), debemos recargar de DB
                        const fechasLocales = Object.keys(numerosResaltados);
                        const fInicioDate = new Date(fInicioISO + 'T12:00:00');
                        const fFinDate = new Date(fFinISO + 'T12:00:00');
                        
                        let localesCoinciden = true;
                        if (fechasLocales.length > 0) {
                            // Verificar que al menos una fecha local está dentro del rango actual
                            localesCoinciden = fechasLocales.some(fk => {
                                const d = new Date(fk + 'T12:00:00');
                                return d >= fInicioDate && d <= fFinDate;
                            });
                        }
                        
                        if (localesCoinciden && fechasLocales.length > 0) {
                            // Los datos locales son del rango actual → usarlos (son los más frescos)
                            dataAMostrar.numerosResaltados = JSON.parse(JSON.stringify(numerosResaltados));
                            dataAMostrar.db_intercambios = JSON.parse(JSON.stringify(db_intercambios || {}));
                        } else {
                            // Los datos locales NO coinciden con el rango actual → recargar de DB
                            try {
                                const idBusqueda = `${fInicioISO.replace(/-/g, '')}-${fFinISO.replace(/-/g, '')}`;
                                
                                let { data: dataDB } = await supabaseClient
                                    .from('pizarra_datos')
                                    .select('data, id')
                                    .eq('id', idBusqueda)
                                    .maybeSingle();

                                if (!dataDB) {
                                    let { data: dataActual } = await supabaseClient
                                        .from('pizarra_datos')
                                        .select('data, id')
                                        .eq('id', 'pizarra_actual')
                                        .maybeSingle();
                                    dataDB = dataActual;
                                }

                                if (dataDB && dataDB.data) {
                                    const dParsed = typeof dataDB.data === 'string' ? JSON.parse(dataDB.data) : dataDB.data;
                                    
                                    if (dParsed.numerosResaltados) {
                                        numerosResaltados = dParsed.numerosResaltados;
                                        localStorage.setItem('numerosResaltados', JSON.stringify(numerosResaltados));
                                    }
                                    if (dParsed.intercambios || dParsed.db_intercambios) {
                                        db_intercambios = dParsed.intercambios || dParsed.db_intercambios;
                                        localStorage.setItem('db_intercambios', JSON.stringify(db_intercambios));
                                    }
                                    dataAMostrar = { ...dataAMostrar, ...dParsed };
                                }
                            } catch (e) { console.warn("Error de sincronización:", e); }
                        }
                    }

                    // Renderizado final
                    const tieneResaltados = Object.keys(dataAMostrar.numerosResaltados || {}).length > 0;

                    if (!tieneResaltados && sincronizarConDB) {
                        // Si no hay nada, intentar buscar la anterior como referencia
                        try {
                            const idPizarraActualRef = `${fInicioISO.replace(/-/g, '')}-${fFinISO.replace(/-/g, '')}`;
                            const { data } = await supabaseClient.from('pizarra_datos')
                                .select('id, data')
                                .neq('id', 'global_unidades_status')
                                .neq('id', 'mantenimiento_v1')
                                .neq('id', 'pizarra_actual')
                                .order('updated_at', { ascending: false });

                            const filtered = (data || []).filter(reg => 
                                /^\d{8}-\d{8}$/.test(reg.id) && reg.id !== idPizarraActualRef
                            );

                            if (filtered && filtered.length > 0) {
                                const ref = typeof filtered[0].data === 'string' ? JSON.parse(filtered[0].data) : filtered[0].data;
                                finalHTML = generarTablasSantaRosa(ref, "📜 Referencia: Pizarra Anterior", true);
                            }
                        } catch (e) { }
                    }

                    if (!finalHTML) {
                        finalHTML = generarTablasSantaRosa(dataAMostrar, "📋 Asignaciones Actuales", false);
                    }
                }

                contenedor.innerHTML = finalHTML;
            }

            // 3. Función para abrir el modal (ahora más inteligente)
            async function abrirModalPizarraSantaRosa() {
                const modalId = 'modalPizarraSantaRosa';
                let modal = document.getElementById(modalId);

                if (!modal) {
                    modal = document.createElement('div');
                    modal.className = 'modal no-print';
                    modal.id = modalId;
                    modal.style.display = 'flex';
                    modal.innerHTML = `
                        <div class="modal-content" style="max-width: 98%; max-height: 98vh; width: 1550px; display: flex; flex-direction: column; background: #f1f3f5; padding: 15px;">
                            <h3 style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #dee2e6; padding-bottom: 10px; margin-bottom: 15px; color: #2c3e50; font-size: 1.25em;">
                                <div style="display: flex; align-items: center; gap: 15px;">
                                    <span>📋 Gestión Santa Rosa</span>
                                    <select id="selectTipoAsignacion" onchange="actualizarContenidoSantaRosa(true)" style="padding: 5px 12px; border-radius: 8px; border: 2px solid #cbd5e0; font-size: 0.75em; cursor: pointer; background: white; color: #2d3748; font-weight: 700; outline: none; transition: all 0.2s; box-shadow: 0 2px 4px rgba(0,0,0,0.05);">
                                        <option value="actual">📋 Asignaciones Actuales</option>
                                        <option value="anterior">📜 Asignaciones Anteriores</option>
                                    </select>
                                </div>
                                <div style="display: flex; gap: 10px;">
                                    <button onclick="actualizarContenidoSantaRosa(true)" class="btn-success" style="padding: 8px 15px; font-size: 0.85em; width: auto;">🔄 Actualizar</button>
                                    <button onclick="abrirModalGestionStatusUnidad()" class="btn-primary" style="padding: 8px 15px; font-size: 0.85em; width: auto;">⚙️ Gestionar Estado</button>
                                    <button onclick="abrirModalUbicarUnidad()" class="btn-info" style="padding: 8px 15px; font-size: 0.85em; width: auto;">📍 Ubicar Unidad</button>
                                    <button onclick="resaltarNumeros()" class="btn-warning" style="padding: 8px 15px; font-size: 0.85em; width: auto;">🎨 Aplicar Resaltado</button>
                                    <button onclick="cerrarModalSantaRosa()" class="btn-danger" style="padding: 8px 15px; font-size: 0.85em; width: auto; height: auto;">❌ Cerrar</button>
                                </div>
                            </h3>
                            <div style="display: grid; grid-template-columns: 35% 65%; gap: 20px; flex: 1; overflow: hidden;">
                                <div id="columna-pizarra-santa-rosa" style="overflow-y: auto; background: white; border-radius: 12px; border: 1px solid #dee2e6; padding: 10px; display: flex; flex-direction: column;">
                                    <div id="contenido-pizarra-santa-rosa" style="flex: 1;">Cargando...</div>
                                    
                                    <!-- Leyenda de colores -->
                                    <div style="margin-top: 15px; text-align: center; border-top: 1px solid #eee; padding-top: 10px; background: #f8f9fa; border-radius: 0 0 8px 8px;">
                                        <span class="leyenda-item" style="display:inline-flex; align-items:center; margin-right: 15px; font-size: 0.75em; font-weight: 700; color: #4a5568;">
                                            <div style="width:10px; height:10px; background: #007bff; margin-right: 5px; border-radius:2px;"></div> Mañana
                                        </span>
                                        <span class="leyenda-item" style="display:inline-flex; align-items:center; margin-right: 15px; font-size: 0.75em; font-weight: 700; color: #4a5568;">
                                            <div style="width:10px; height:10px; background: #ffc107; margin-right: 5px; border-radius:2px;"></div> Tarde
                                        </span>
                                        <span class="leyenda-item" style="display:inline-flex; align-items:center; margin-right: 15px; font-size: 0.75em; font-weight: 700; color: #4a5568;">
                                            <div style="width:10px; height:10px; background: #dc3545; margin-right: 5px; border-radius:2px;"></div> Fallida/Inhab.
                                        </span>
                                        <span class="leyenda-item" style="display:inline-flex; align-items:center; font-size: 0.75em; font-weight: 700; color: #4a5568;">
                                            <div style="width:10px; height:10px; background: #555; margin-right: 5px; border-radius:2px;"></div> No Santa Rosa
                                        </span>
                                    </div>
                                </div>
                                <div id="columna-resaltado-config" style="overflow-y: auto; background: #fff; border-radius: 12px; border: 1px solid #dee2e6; padding: 15px; font-size: 0.85em;">
                                    <h4 style="margin-top: 0; color: #2c3e50; border-bottom: 1px solid #eee; padding-bottom: 8px;">Configuración de Resaltado</h4>
                                    <div id="contenedor-resaltado-clonado"></div>
                                </div>
                            </div>
                        </div>`;
                    document.body.appendChild(modal);

                    // Mover el contenedor de configuración al modal
                    const config = document.querySelector('.resaltar-numero-container');
                    if (config) {
                        config.style.display = 'block';
                        modal.querySelector('#contenedor-resaltado-clonado').appendChild(config);
                    }
                }

                actualizarContenidoSantaRosa(true); // Primera vez sincroniza de DB
            }

            function cerrarModalSantaRosa() {
                const modal = document.getElementById('modalPizarraSantaRosa');
                if (modal) {
                    const config = modal.querySelector('.resaltar-numero-container');
                    const originalParent = document.querySelector('.controles-derecha > div') || document.querySelector('.controles-derecha');
                    if (config && originalParent) {
                        originalParent.appendChild(config);
                        config.style.display = 'none';
                    }
                    modal.remove();
                }
            }

            function abrirModalUbicarUnidad() {
                const modalId = 'modalUbicarUnidad';
                let modal = document.getElementById(modalId);

                if (!modal) {
                    modal = document.createElement('div');
                    modal.className = 'modal no-print';
                    modal.id = modalId;
                    modal.style.display = 'flex';
                    modal.style.zIndex = '2000'; // Asegurar que esté por encima de otros modales
                    modal.innerHTML = `
                        <div class="modal-content" style="max-width: 420px; border-radius: 12px; box-shadow: 0 15px 35px rgba(0,0,0,0.25); border: 2px solid #667eea; background: #fff; padding: 25px;">
                            <h3 style="margin-top: 0; color: #2c3e50; border-bottom: 2px solid #667eea; padding-bottom: 12px; margin-bottom: 20px; display: flex; align-items: center; gap: 10px;">
                                📍 Ubicar Unidad
                            </h3>
                            <div class="input-group" style="margin-bottom: 20px;">
                                <label style="font-weight: 700; color: #4a5568; display: block; margin-bottom: 8px; font-size: 0.9em;">Ingrese el número de unidad:</label>
                                <input type="number" id="numUbicarUnidad" placeholder="Ej: 16" min="1" inputmode="numeric" 
                                       style="width: 100%; padding: 12px; border: 2px solid #e2e8f0; border-radius: 8px; font-size: 1.1em; outline: none; transition: border-color 0.2s;"
                                       onfocus="this.style.borderColor='#667eea'"
                                       onblur="this.style.borderColor='#e2e8f0'"
                                       onkeyup="if(event.key==='Enter') ejecutarUbicarUnidad()">
                            </div>
                            <div class="modal-buttons" style="display: flex; gap: 12px;">
                                <button onclick="ejecutarUbicarUnidad()" class="btn-success" style="flex: 2; padding: 12px; font-weight: 700; border-radius: 8px;">🔍 Localizar</button>
                                <button onclick="cerrarModalUbicarUnidad()" class="btn-danger" style="flex: 1; padding: 12px; font-weight: 600; border-radius: 8px;">Cerrar</button>
                            </div>
                            <div style="margin-top: 20px; font-size: 0.8em; color: #718096; line-height: 1.5; background: #f7fafc; padding: 12px; border-radius: 6px; border-left: 3px solid #667eea;">
                                💡 <strong>Instrucciones:</strong> Al localizar, se resaltarán los formularios correspondientes a los días que la unidad tiene asignada trabajo. 
                                <br><br>
                                <span style="color: #4a5568;">Mantendremos las asignaciones actuales intactas y solo modificaremos visualmente los formularios para tu conveniencia.</span>
                            </div>
                        </div>
                    `;
                    document.body.appendChild(modal);
                } else {
                    modal.style.display = 'flex';
                }

                // Enfocar el input
                setTimeout(() => {
                    const input = document.getElementById('numUbicarUnidad');
                    if (input) {
                        input.value = '';
                        input.focus();
                    }
                }, 100);
            }

            function cerrarModalUbicarUnidad() {
                const modal = document.getElementById('modalUbicarUnidad');
                if (modal) modal.style.display = 'none';
            }

            function ejecutarUbicarUnidad() {
                const num = parseInt(document.getElementById('numUbicarUnidad').value);
                if (isNaN(num) || num <= 0) {
                    mostrarMensaje("❌ Ingrese un número de unidad válido");
                    return;
                }

                // Realizar el resaltado
                realizarResaltadoUnidad(num);

                // Cerrar el modal
                cerrarModalUbicarUnidad();
            }

            function realizarResaltadoUnidad(num) {
                const resultados = buscarNumeroEnSecuencia(num);
                if (resultados.length === 0) {
                    mostrarMensaje(`ℹ️ La unidad ${num} no tiene asignaciones en el rango actual.`);
                    return;
                }

                // Crear un Set de fechas de trabajo (formato YYYY-MM-DD) para búsqueda rápida
                const fechasTrabajo = new Set(resultados.map(res => `${res.fecha.getFullYear()}-${(res.fecha.getMonth() + 1).toString().padStart(2, '0')}-${res.fecha.getDate().toString().padStart(2, '0')}`));

                let resaltadosCount = 0;
                let primeraColumna = null;

                // 1. Iterar a través de los 20 formularios que YA ESTÁN puestos y ordenados
                // No alteramos las fechas, solo buscamos coincidencias visuales
                for (let i = 1; i <= 20; i++) {
                    const fInput = document.getElementById('fechaResaltar' + i);
                    if (!fInput) continue;

                    const fechaForm = fInput.value; // Valor actual del input (YYYY-MM-DD)
                    const nAzul = document.getElementById('numeroAzul' + i);
                    const nAmar = document.getElementById('numeroAmarillo' + i);
                    const columna = fInput.closest('.columna-resaltado');

                    // LIMPIAR resaltados previos (pero MANTENER los números y la fecha intactos)
                    if (columna) {
                        columna.style.backgroundColor = '#f8f9fa';
                        columna.style.border = 'none';
                        columna.style.boxShadow = 'none';
                    }

                    // 2. Si la fecha del formulario coincide con un día de trabajo de la unidad
                    if (fechaForm && fechasTrabajo.has(fechaForm)) {
                        // Resaltado visual de la columna
                        if (columna) {
                            if (!primeraColumna) primeraColumna = columna;
                            columna.style.backgroundColor = '#fff9c4';
                            columna.style.border = '2px solid #fbc02d';
                            columna.style.borderRadius = '8px';
                            columna.style.boxShadow = '0 5px 15px rgba(251, 192, 45, 0.3)';
                            columna.style.transition = 'all 0.3s ease';
                        }
                        resaltadosCount++;
                    }
                }

                if (resaltadosCount > 0) {
                    if (typeof actualizarContenidoSantaRosa === 'function') {
                        actualizarContenidoSantaRosa(false);
                    }
                    mostrarMensaje(`✅ Se resaltaron ${resaltadosCount} formularios donde la unidad ${num} trabaja.`);
                    if (primeraColumna) {
                        primeraColumna.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }
                    if (typeof aplicarEstiloCamposInicial === 'function') {
                        setTimeout(aplicarEstiloCamposInicial, 100);
                    }
                } else {
                    mostrarMensaje(`ℹ️ La unidad ${num} no coincide con ninguna de las fechas actuales del formulario.`);
                }
            }

            // ============================================================
            // LÓGICA PARA UNIDADES EXTRAS (FUERA DE PIZARRA)
            // ============================================================

            let unidadesExtrasLocal = [];

            function abrirModalUnidadesExtras() {
                const modal = document.getElementById('modalUnidadesExtras');
                if (modal) {
                    modal.style.display = 'flex';
                    cargarUnidadesExtrasParaEdicion();
                    if (unidadesExtrasLocal.length === 0) {
                        agregarFilaUnidadExtra();
                    }
                }
            }

            function cerrarModalUnidadesExtras() {
                const modal = document.getElementById('modalUnidadesExtras');
                if (modal) modal.style.display = 'none';
            }

            function agregarFilaUnidadExtra(datos = null) {
                const container = document.getElementById('contenedorUnidadesExtras');
                const index = container.children.length;
                const rowId = `unit-row-${Date.now()}-${index}`;

                const unitData = datos || { unidad: '', f_inicio: '', f_fin: '', detalles: ['', '', '', '', ''] };

                const row = document.createElement('div');
                row.className = 'unit-row';
                row.id = rowId;

                let dateInputsHTML = '';
                for (let i = 0; i < 5; i++) {
                    const dateVal = unitData.detalles[i] || '';
                    const dayName = dateVal ? obtenerNombreDiaFull(dateVal) : '';
                    dateInputsHTML += `
                        <div class="date-input-group">
                            <label>Fecha ${i + 1}</label>
                            <input type="date" value="${dateVal}" onchange="actualizarNombreDiaExtra('${rowId}', ${i}, this.value)">
                            <div class="day-label" id="${rowId}-day-${i}">${dayName}</div>
                        </div>
                    `;
                }

                row.innerHTML = `
                    <button class="btn-remove-unit" onclick="removerFilaUnidadExtra('${rowId}')">✕ Eliminar</button>
                    <div class="unit-row-header">
                        <div class="input-group" style="width: 120px;">
                            <label>Unidad</label>
                            <input type="number" class="extra-unit-num" placeholder="N°" value="${unitData.unidad}">
                        </div>
                        <div class="input-group" style="width: 160px;">
                            <label>📅 Fecha Inicial</label>
                            <input type="date" class="extra-unit-start" value="${unitData.f_inicio}">
                        </div>
                        <div class="input-group" style="width: 160px;">
                            <label>🎯 Fecha Final</label>
                            <input type="date" class="extra-unit-end" value="${unitData.f_fin}">
                        </div>
                    </div>
                    <div class="unit-dates-grid">
                        ${dateInputsHTML}
                    </div>
                `;

                container.appendChild(row);
            }

            function removerFilaUnidadExtra(rowId) {
                const row = document.getElementById(rowId);
                if (row) row.remove();
            }

            function actualizarNombreDiaExtra(rowId, colIdx, dateStr) {
                const label = document.getElementById(`${rowId}-day-${colIdx}`);
                if (label) {
                    label.textContent = dateStr ? obtenerNombreDiaFull(dateStr) : '';
                }
            }

            function obtenerNombreDiaFull(dateStr) {
                if (!dateStr) return '';
                const date = new Date(dateStr + 'T12:00:00');
                const nombre = diasSemana[date.getDay()];
                const numDia = date.getDate();
                return `${nombre} ${numDia}`;
            }

            async function guardarUnidadesExtras() {
                const container = document.getElementById('contenedorUnidadesExtras');
                const units = [];

                // Usamos las variables globales de fecha para asegurar consistencia
                if (!fechaInicio || !fechaFin) {
                    mostrarMensaje('❌ No se puede guardar: Fechas de la pizarra no definidas');
                    return;
                }

                const fInicioStr = formatDateForInput(fechaInicio);
                const fFinStr = formatDateForInput(fechaFin);
                const idActual = `${fInicioStr.replace(/-/g, '')}-${fFinStr.replace(/-/g, '')}`;

                for (const row of container.children) {
                    const unidad = row.querySelector('.extra-unit-num').value;
                    const f_inicio = row.querySelector('.extra-unit-start').value;
                    const f_fin = row.querySelector('.extra-unit-end').value;
                    const inputs = row.querySelectorAll('.unit-dates-grid input[type="date"]');
                    const detalles = Array.from(inputs).map(inp => inp.value).filter(v => v !== '');

                    if (unidad) {
                        units.push({
                            pizarra_id: idActual,
                            unidad: unidad,
                            fecha_inicio: f_inicio || null,
                            fecha_final: f_fin || null,
                            fechas_especificas: detalles
                        });
                    }
                }

                try {
                    // 1. Eliminar anteriores para esta pizarra
                    await supabaseClient.from('unidades_extras').delete().eq('pizarra_id', idActual);

                    // 2. Insertar nuevas
                    if (units.length > 0) {
                        const { error } = await supabaseClient.from('unidades_extras').insert(units);
                        if (error) throw error;
                    }

                    mostrarMensaje('✅ Unidades extras guardadas correctamente');
                    cerrarModalUnidadesExtras();
                    cargarUnidadesExtras(); // Recargar visualización

                    // Registrar en auditoría
                    registrarAuditoria('guardar_unidades_extras', { count: units.length, pizarra: idActual });
                } catch (e) {
                    console.error("Error guardando unidades extras:", e);
                    mostrarMensaje('❌ Error al guardar en la base de datos');
                }
            }

            async function cargarUnidadesExtras() {
                if (!fechaInicio || !fechaFin) return;

                const fInicioStr = formatDateForInput(fechaInicio);
                const fFinStr = formatDateForInput(fechaFin);
                const idActual = `${fInicioStr.replace(/-/g, '')}-${fFinStr.replace(/-/g, '')}`;

                const contenedor = document.getElementById('seccion-unidades-extras');
                const tablaContenedor = document.getElementById('tabla-unidades-extras-resumen');

                try {
                    const { data, error } = await supabaseClient
                        .from('unidades_extras')
                        .select('*')
                        .eq('pizarra_id', idActual);

                    if (error) throw error;

                    // Filtrado adicional en el cliente para asegurar que pertenecen a esta pizarra
                    // (Útil si se comparten IDs por error o para unidades globales que no aplican)
                    const dataFiltrada = (data || []).filter(u => {
                        // 1. Verificar si alguna fecha específica cae en el rango actual
                        const tieneFechaEnRango = (u.fechas_especificas || []).some(f => {
                            const d = new Date(f + 'T12:00:00');
                            return d >= fechaInicio && d <= fechaFin;
                        });

                        // 2. O si el rango de la unidad solapa con el de la pizarra
                        let solapaRango = false;
                        if (u.fecha_inicio && u.fecha_final) {
                            const uStart = new Date(u.fecha_inicio + 'T00:00:00');
                            const uEnd = new Date(u.fecha_final + 'T23:59:59');
                            solapaRango = (uStart <= fechaFin && uEnd >= fechaInicio);
                        }

                        return tieneFechaEnRango || solapaRango;
                    });

                    if (dataFiltrada.length > 0) {
                        unidadesExtrasLocal = dataFiltrada;
                        contenedor.style.display = 'block';

                        let html = `
                            <table class="summary-extras-table">
                                <thead>
                                    <tr>
                                        <th>🚍 Unidad</th>
                                        <th>📅 Rango de Trabajo</th>
                                        <th>📍 Fechas Específicas</th>
                                    </tr>
                                </thead>
                                <tbody>
                        `;

                        dataFiltrada.forEach(u => {
                            const rango = (u.fecha_inicio && u.fecha_final)
                                ? `Desde ${u.fecha_inicio.split('-').reverse().join('/')} hasta ${u.fecha_final.split('-').reverse().join('/')}`
                                : 'Rango no especificado';

                            const fechasBadges = u.fechas_especificas.map(f => {
                                const [y, m, d] = f.split('-');
                                const dt = new Date(y, m - 1, d);
                                const nom = diasSemana[dt.getDay()];
                                return `<span class="badge-fecha-extra"><b>${nom}</b> ${d}/${m}</span>`;
                            }).join(' ');

                            html += `
                                <tr>
                                    <td style="font-weight: 800; font-size: 1.1em; color: #c05621;">${u.unidad}</td>
                                    <td>${rango}</td>
                                    <td>${fechasBadges || '<i style="color:#a0aec0">Sin fechas asignadas</i>'}</td>
                                </tr>
                            `;
                        });

                        html += `</tbody></table>`;
                        tablaContenedor.innerHTML = html;
                    } else {
                        unidadesExtrasLocal = [];
                        contenedor.style.display = 'none';
                    }
                } catch (e) {
                    console.error("Error cargando unidades extras:", e);
                    contenedor.style.display = 'none';
                }
            }

            function cargarUnidadesExtrasParaEdicion() {
                const container = document.getElementById('contenedorUnidadesExtras');
                container.innerHTML = '';

                unidadesExtrasLocal.forEach(u => {
                    agregarFilaUnidadExtra({
                        unidad: u.unidad,
                        f_inicio: u.fecha_inicio,
                        f_fin: u.fecha_final,
                        detalles: u.fechas_especificas
                    });
                });
            }

            // Integrar en el ciclo de vida de la página
            const originalGenerarDias = generarDias;
            generarDias = function () {
                originalGenerarDias();
                cargarUnidadesExtras(); // Llamar a cargar extras cada vez que se regeneran los días
            };

            // Asegurar que se carguen al inicio
            document.addEventListener('DOMContentLoaded', function () {
                setTimeout(cargarUnidadesExtras, 1500);
            });

        </script>