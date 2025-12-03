let mapa, mapaSeleccion, marcadorSeleccion;
let clientesSeleccionados = [];
let polylineRuta = null;

const COORDS_DEFAULT = [25.590556, -99.9902];
const storage = {
    get: () => JSON.parse(localStorage.getItem("clientes")) || [],
    set: (data) => localStorage.setItem("clientes", JSON.stringify(data))
};

function inicializarMapa() {
    if (!mapa) {
        mapa = L.map("mapa").setView(COORDS_DEFAULT, 12);
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19 }).addTo(mapa);
    }
}

function crearMarcador(lat, lng) {
    return L.divIcon({
        className: 'custom-marker',
        html: `<div style="background: #2563eb; width: 30px; height: 30px; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); border: 3px solid white; box-shadow: 0 2px 8px rgba(0,0,0,0.3);"></div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 30]
    });
}

function actualizarUI() {
    const clientes = storage.get();
    document.getElementById("clientCount").textContent = `${clientes.length} cliente${clientes.length !== 1 ? 's' : ''}`;
    document.getElementById("distanciaTotal").textContent = polylineRuta ? `${calcularDistancia()} km` : '0 km';
    document.getElementById("puntosVisita").textContent = clientesSeleccionados.length;
}

function cargarClientes() {
    const lista = document.getElementById("listaClientes");
    const clientes = storage.get();
    
    lista.innerHTML = clientes.length === 0 ? `
        <div class="empty-state">
            <i class="bi bi-inbox"></i>
            <p>No hay clientes registrados</p>
            <small>Agrega tu primer cliente para comenzar</small>
        </div>
    ` : '';

    if (clientes.length === 0) {
        if (mapa) mapa.setView(COORDS_DEFAULT, 12);
        actualizarUI();
        return;
    }

    inicializarMapa();
    mapa.eachLayer(layer => layer instanceof L.Marker && mapa.removeLayer(layer));

    clientes.forEach((cliente, index) => {
        const card = document.createElement("div");
        card.className = "client-item";
        card.dataset.index = index;
        card.innerHTML = `
            <div class="client-info">
                <div class="client-name">${cliente.nombre}</div>
                <div class="client-details">
                    <div class="client-company"><i class="bi bi-building"></i>${cliente.empresa}</div>
                    <div class="client-email"><i class="bi bi-envelope"></i>${cliente.correo}</div>
                </div>
            </div>
            <button class="btn-remove" data-index="${index}"><i class="bi bi-trash"></i></button>
        `;
        
        card.addEventListener("click", (e) => !e.target.closest(".btn-remove") && seleccionarCliente(card, index));
        card.querySelector(".btn-remove").addEventListener("click", (e) => {
            e.stopPropagation();
            eliminarCliente(index);
        });
        
        lista.appendChild(card);

        L.marker([parseFloat(cliente.latitud), parseFloat(cliente.longitud)], { icon: crearMarcador() })
            .addTo(mapa)
            .bindPopup(`<strong>${cliente.nombre}</strong><br>${cliente.empresa}`);
    });

    const markers = clientes.map(c => L.marker([parseFloat(c.latitud), parseFloat(c.longitud)]));
    const group = new L.featureGroup(markers);
    mapa.fitBounds(group.getBounds().pad(0.5));
    
    actualizarUI();
}

function seleccionarCliente(card, index) {
    const clientes = storage.get();
    const posicion = clientesSeleccionados.findIndex(c => c.index === index);
    
    if (posicion !== -1) {
        card.classList.remove("selected");
        card.querySelector(".order-badge")?.remove();
        clientesSeleccionados.splice(posicion, 1);
    } else {
        card.classList.add("selected");
        clientesSeleccionados.push({ index, data: clientes[index] });
    }
    
    actualizarNumeracion();
    dibujarRuta();
}

function actualizarNumeracion() {
    document.querySelectorAll(".order-badge").forEach(el => el.remove());
    clientesSeleccionados.forEach((item, orden) => {
        const card = document.querySelector(`.client-item[data-index="${item.index}"]`);
        if (card) {
            const badge = document.createElement("span");
            badge.className = "order-badge";
            badge.textContent = orden + 1;
            card.appendChild(badge);
        }
    });
}

function dibujarRuta() {
    if (polylineRuta) {
        mapa.removeLayer(polylineRuta);
        polylineRuta = null;
    }

    if (clientesSeleccionados.length >= 2) {
        const puntos = clientesSeleccionados.map(c => [parseFloat(c.data.latitud), parseFloat(c.data.longitud)]);
        polylineRuta = L.polyline(puntos, { color: "#2563eb", weight: 4, opacity: 0.8 }).addTo(mapa);
        mapa.fitBounds(polylineRuta.getBounds().pad(0.3));
    }
    
    actualizarUI();
}

function calcularDistancia() {
    if (!polylineRuta) return 0;
    const latlngs = polylineRuta.getLatLngs();
    let distancia = 0;
    for (let i = 0; i < latlngs.length - 1; i++) {
        distancia += latlngs[i].distanceTo(latlngs[i + 1]);
    }
    return (distancia / 1000).toFixed(2);
}

function limpiarRuta() {
    if (clientesSeleccionados.length === 0) return alert("No hay ruta para limpiar");
    if (!confirm("¿Deseas limpiar la ruta seleccionada?")) return;
    
    if (polylineRuta) {
        mapa.removeLayer(polylineRuta);
        polylineRuta = null;
    }
    
    document.querySelectorAll(".client-item").forEach(card => card.classList.remove("selected"));
    document.querySelectorAll(".order-badge").forEach(el => el.remove());
    clientesSeleccionados = [];
    actualizarUI();
}

function eliminarCliente(index) {
    if (!confirm("¿Estás seguro de eliminar este cliente?")) return;
    
    const clientes = storage.get();
    clientes.splice(index, 1);
    storage.set(clientes);
    
    clientesSeleccionados = [];
    if (polylineRuta) {
        mapa.removeLayer(polylineRuta);
        polylineRuta = null;
    }
    
    cargarClientes();
}

document.getElementById("formCliente").addEventListener("submit", (e) => {
    e.preventDefault();
    
    const clientes = storage.get();
    clientes.push({
        nombre: document.getElementById("nombre").value,
        correo: document.getElementById("correo").value,
        empresa: document.getElementById("empresa").value,
        latitud: document.getElementById("latitud").value,
        longitud: document.getElementById("longitud").value
    });
    storage.set(clientes);
    
    e.target.reset();
    if (marcadorSeleccion) {
        marcadorSeleccion.remove();
        marcadorSeleccion = null;
    }
    
    cargarClientes();
    bootstrap.Modal.getInstance(document.getElementById("modalCliente")).hide();
});

document.getElementById("modalCliente").addEventListener("shown.bs.modal", () => {
    if (!mapaSeleccion) {
        mapaSeleccion = L.map("mapaSeleccion").setView(COORDS_DEFAULT, 12);
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19 }).addTo(mapaSeleccion);

        mapaSeleccion.on("click", (e) => {
            document.getElementById("latitud").value = e.latlng.lat.toFixed(6);
            document.getElementById("longitud").value = e.latlng.lng.toFixed(6);
            
            if (marcadorSeleccion) marcadorSeleccion.remove();
            marcadorSeleccion = L.marker([e.latlng.lat, e.latlng.lng], { icon: crearMarcador() }).addTo(mapaSeleccion);
        });
    }
    setTimeout(() => mapaSeleccion.invalidateSize(), 300);
});

document.getElementById("modalCliente").addEventListener("hidden.bs.modal", () => {
    if (marcadorSeleccion) {
        marcadorSeleccion.remove();
        marcadorSeleccion = null;
    }
});

document.getElementById("btnLimpiar").addEventListener("click", limpiarRuta);
document.addEventListener("DOMContentLoaded", cargarClientes);