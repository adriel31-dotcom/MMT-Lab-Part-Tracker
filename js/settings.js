const SettingsPage = {
    locations: [],
    editingCode: null,

    async init() {
        this.bindEvents();
        await this.loadLocations();
    },

    bindEvents() {
        document.getElementById("refreshBtn").addEventListener("click", () => this.loadLocations());
        document.getElementById("addBtn").addEventListener("click", () => this.openForm());
        document.getElementById("cancelBtn").addEventListener("click", () => this.closeForm());
        document.getElementById("saveBtn").addEventListener("click", () => this.saveLocation());
        document.getElementById("search").addEventListener("input", () => this.render());
    },

    showMessage(text, type = "") {
        const box = document.getElementById("message");
        box.textContent = text;
        box.className = `message ${type}`;
        box.hidden = false;
        clearTimeout(this.messageTimer);
        this.messageTimer = setTimeout(() => { box.hidden = true; }, 5000);
    },

    normalize(payload) {
        if (Array.isArray(payload)) return payload;
        if (Array.isArray(payload.locations)) return payload.locations;
        if (Array.isArray(payload.value)) return payload.value;
        if (Array.isArray(payload.body)) return payload.body;
        return [];
    },

    async loadLocations() {
        const body = document.getElementById("locationsBody");
        body.innerHTML = `<tr><td colspan="5" class="empty-state">Loading locations...</td></tr>`;

        if (!FLOWS.GET_LOCATIONS_API) {
            this.showMessage("GET_LOCATIONS_API is not configured in config.js.", "error");
            return;
        }

        try {
            const response = await fetch(FLOWS.GET_LOCATIONS_API, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({})
            });

            if (!response.ok) throw new Error(await response.text());

            const payload = await response.json();
            this.locations = this.normalize(payload).map(x => ({
                code: x.code ?? x.Code ?? "",
                area: x.area ?? x.Area ?? "",
                zone: x.zone ?? x.Zone ?? "",
                active: x.active === true || x.active === "true" || x.Active === true || x.Active === "Yes",
                remarks: x.remarks ?? x.Remarks ?? ""
            }));

            this.updateAreaSuggestions();
            this.render();
            this.showMessage(`Loaded ${this.locations.length} location(s).`, "success");
        } catch (err) {
            console.error(err);
            this.showMessage("Unable to load locations. Check the Get Locations API.", "error");
            body.innerHTML = `<tr><td colspan="5" class="empty-state">Unable to load locations.</td></tr>`;
        }
    },

    updateAreaSuggestions() {
        const datalist = document.getElementById("areaSuggestions");
        datalist.innerHTML = "";
        [...new Set(this.locations.map(x => x.area).filter(Boolean))].sort().forEach(area => {
            const option = document.createElement("option");
            option.value = area;
            datalist.appendChild(option);
        });
    },

    render() {
        const query = document.getElementById("search").value.trim().toLowerCase();
        const body = document.getElementById("locationsBody");
        const rows = this.locations.filter(x =>
            !query || [x.code, x.area, x.zone].some(v => String(v).toLowerCase().includes(query))
        );

        document.getElementById("locationCount").textContent = `${rows.length} shown • ${this.locations.length} total`;

        if (!rows.length) {
            body.innerHTML = `<tr><td colspan="5" class="empty-state">No locations found.</td></tr>`;
            return;
        }

        body.innerHTML = "";
        rows.forEach(location => {
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td>${this.escape(location.code)}</td>
                <td>${this.escape(location.area)}</td>
                <td>${this.escape(location.zone)}</td>
                <td><span class="status-badge ${location.active ? "status-active" : "status-inactive"}">${location.active ? "Active" : "Inactive"}</span></td>
                <td><button class="edit-btn" type="button">Edit</button></td>
            `;
            tr.querySelector("button").addEventListener("click", () => this.openForm(location));
            body.appendChild(tr);
        });
    },

    openForm(location = null) {
        document.getElementById("formCard").hidden = false;
        document.getElementById("formTitle").textContent = location ? "Edit Location" : "Add Location";
        document.getElementById("locationCode").value = location?.code || "";
        document.getElementById("locationCode").disabled = !!location;
        document.getElementById("area").value = location?.area || "";
        document.getElementById("zone").value = location?.zone || "";
        document.getElementById("active").checked = location ? location.active : true;
        document.getElementById("remarks").value = location?.remarks || "";
        this.editingCode = location?.code || null;
        document.getElementById("formCard").scrollIntoView({ behavior: "smooth", block: "start" });
    },

    closeForm() {
        document.getElementById("formCard").hidden = true;
        this.editingCode = null;
        document.getElementById("locationCode").disabled = false;
    },

    async saveLocation() {
        const code = document.getElementById("locationCode").value.trim();
        const area = document.getElementById("area").value.trim();
        const zone = document.getElementById("zone").value.trim();
        const active = document.getElementById("active").checked;
        const remarks = document.getElementById("remarks").value.trim();

        if (!code || !area || !zone) {
            this.showMessage("Location Code, Area Lab and Zone / Station are required.", "error");
            return;
        }

        if (!FLOWS.MANAGE_LOCATION_API) {
            this.showMessage("The Manage Location API is not configured yet. The Get Locations API is working; next create the Add/Update flow and paste its URL into config.js.", "error");
            return;
        }

        const saveBtn = document.getElementById("saveBtn");
        saveBtn.disabled = true;
        saveBtn.textContent = "Saving...";

        try {
            const response = await fetch(FLOWS.MANAGE_LOCATION_API, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: this.editingCode ? "update" : "create",
                    code,
                    area,
                    zone,
                    active,
                    remarks
                })
            });

            if (!response.ok) throw new Error(await response.text());
            const result = await response.json();
            if (result.success === false) throw new Error(result.message || "Location update failed.");

            this.closeForm();
            await this.loadLocations();
            this.showMessage(this.editingCode ? "Location updated successfully." : "Location added successfully.", "success");
        } catch (err) {
            console.error(err);
            this.showMessage(`Unable to save location: ${err.message}`, "error");
        } finally {
            saveBtn.disabled = false;
            saveBtn.textContent = "Save Location";
        }
    },

    escape(value) {
        return String(value ?? "").replace(/[&<>'"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;","\"":"&quot;"}[c]));
    }
};

document.addEventListener("DOMContentLoaded", () => SettingsPage.init());
