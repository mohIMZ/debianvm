import { useEffect, useState } from "react";
import { machine } from "../../vm/machine";
import { HOME } from "../../vm/guestfs";
import * as idb from "../../vm/idb";
import { IMAGE_URL, PUBLIC_RELAY } from "../../vm/config";
import { SKINS, prefsStore, usePrefs } from "../prefs";
import { SkinLogo } from "../icons";
import { downloadBlob, formatSize, importZip, pickFiles, zipFolder } from "../actions";
import { useMachineStatus } from "../hooks";

export function SettingsApp() {
    const prefs = usePrefs();
    const status = useMachineStatus();
    const [mem, setMem] = useState(machine.settings.memoryMB);
    const [relay, setRelay] = useState(machine.settings.networkRelay);
    const [usage, setUsage] = useState<string>("");
    const [offline, setOffline] = useState<string>("");
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        idb.storageEstimate().then(e => e && setUsage(`${formatSize(e.usage)} / ${formatSize(e.quota)}`));
    }, [status.phase]);

    const vmChanged = mem !== machine.settings.memoryMB || relay !== machine.settings.networkRelay;

    async function applyVm() {
        if(relay && !/^(wss?|wisps?):\/\/|^fetch(:\/\/.*)?$/.test(relay)) {
            alert("L'URL réseau doit commencer par wss://, ws://, wisp://, wisps:// ou valoir \"fetch\"");
            return;
        }
        if(!confirm("La machine doit redémarrer pour appliquer. Vos fichiers sont conservés. Continuer ?")) return;
        await machine.saveNow();
        await machine.saveSettings({ memoryMB: mem, networkRelay: relay.trim() });
        location.reload();
    }

    async function exportHome() {
        setBusy(true);
        try { downloadBlob(await zipFolder(HOME + "/LTHT"), "LTHT.zip"); }
        catch(e: any) { alert(e.message); }
        finally { setBusy(false); }
    }

    async function importHome() {
        const items = await pickFiles({ accept: ".zip,application/zip" });
        if(!items.length) return;
        const overwrite = confirm(`Décompresser "${items[0].file.name}" dans le dossier personnel (${HOME}).\n\nOK = remplacer les fichiers de même nom, Annuler = garder les fichiers existants`);
        setBusy(true);
        try { alert(`${await importZip(items[0].file, HOME, overwrite)} fichier(s) importé(s)`); }
        catch(e: any) { alert(e.message); }
        finally { setBusy(false); }
    }

    async function reset() {
        if(!confirm("RÉINITIALISER LA MACHINE va SUPPRIMER TOUS les fichiers créés ou modifiés et repartir de la machine d'origine.\n\nExportez un .zip avant si besoin. Continuer ?")) return;
        if(prompt('Tapez le mot "EFFACER" pour confirmer la réinitialisation :') !== "EFFACER") return;
        await machine.factoryReset();
    }

    async function cacheAll() {
        if(!machine.manifest) return;
        if(!confirm(`Télécharger toute la machine Debian (~${formatSize(machine.manifest.compressed)}) pour l'utiliser entièrement hors ligne ?`)) return;
        setOffline("Lecture de la liste des fichiers...");
        try {
            const fsj = await (await fetch(IMAGE_URL + "fs.json?v=" + machine.manifest.version)).json();
            for(const f of ["bzImage", "initrd.img"]) await fetch(IMAGE_URL + f + "?v=" + machine.manifest.version);
            const names = new Set<string>();
            const walk = (list: any[]) => {
                for(const e of list) {
                    if(Array.isArray(e[6])) walk(e[6]);
                    else if((e[3] & 0o170000) === 0o100000) names.add(e[6]);
                }
            };
            walk(fsj.fsroot);
            const all = [...names];
            let done = 0;
            const cache = await caches.open("ltht-image-base");
            const worker = async () => {
                while(all.length) {
                    const n = all.pop()!;
                    const url = new URL(IMAGE_URL + "base/" + n, location.href).href;
                    if(!await cache.match(url)) {
                        const r = await fetch(url);
                        if(r.ok) await cache.put(url, r);
                    }
                    if(++done % 50 === 0) setOffline(`${done}/${names.size} fichiers téléchargés...`);
                }
            };
            await Promise.all(Array.from({ length: 8 }, worker));
            setOffline(`Terminé : ${names.size} fichiers disponibles hors ligne.`);
        } catch(e: any) {
            setOffline("Erreur : " + e.message);
        }
    }

    return (
        <div className="app-settings scroll">
            <section>
                <h3>Apparence (thème)</h3>
                <p className="muted">Le thème ne change que les couleurs et les icônes. Le système reste toujours Debian 12 (bookworm) i386.</p>
                <div className="skins">
                    {SKINS.map(s => (
                        <button key={s.id} className={"skin-card skin-" + s.id + (prefs.skin === s.id ? " active" : "")}
                                onClick={() => prefsStore.set({ skin: s.id })}>
                            <SkinLogo skin={s.id} size={28} />
                            <b>{s.name}</b>
                            <span className="muted">{s.note}</span>
                        </button>
                    ))}
                </div>
                <label className="field">Taille du texte du terminal
                    <input type="range" min={10} max={28} value={prefs.termFontSize}
                           onChange={e => prefsStore.set({ termFontSize: +e.target.value })} />
                    <span>{prefs.termFontSize}px</span>
                </label>
                <label className="field">Taille du texte de l'éditeur
                    <input type="range" min={10} max={28} value={prefs.editorFontSize}
                           onChange={e => prefsStore.set({ editorFontSize: +e.target.value })} />
                    <span>{prefs.editorFontSize}px</span>
                </label>
            </section>

            <section>
                <h3>Fichiers et données</h3>
                <p className="muted">Toutes les modifications du disque sont enregistrées automatiquement dans le navigateur (IndexedDB) toutes les quelques secondes.
                    Espace utilisé : {usage || "?"}{machine.persist ? `, ${machine.persist.changedCount} élément(s) modifié(s)` : ""}.</p>
                <div className="row-buttons">
                    <button onClick={exportHome} disabled={busy || status.phase !== "ready"}>Exporter le dossier ~/LTHT (.zip)</button>
                    <button onClick={importHome} disabled={busy || status.phase !== "ready"}>Importer un .zip dans ~/</button>
                </div>
                <div className="row-buttons">
                    <button onClick={cacheAll} disabled={status.phase !== "ready"}>Télécharger la machine pour un usage hors ligne</button>
                    {offline && <span className="muted">{offline}</span>}
                </div>
            </section>

            <section>
                <h3>Machine virtuelle</h3>
                <label className="field">Mémoire vive (RAM)
                    <select value={mem} onChange={e => setMem(+e.target.value)}>
                        {[256, 384, 512, 768, 1024].map(m => <option key={m} value={m}>{m} MB</option>)}
                    </select>
                </label>
                <label className="field col">Réseau de la machine (relais v86)
                    <input type="text" placeholder="vide = pas de réseau ; ex. wss://relay.widgetry.org/ ou ws://localhost:8080/" value={relay}
                           onChange={e => setRelay(e.target.value)} />
                </label>
                <div className="row-buttons">
                    <button onClick={() => setRelay(PUBLIC_RELAY)} disabled={relay === PUBLIC_RELAY}>Relais public</button>
                    <button onClick={() => setRelay("")} disabled={!relay}>Couper le réseau</button>
                </div>
                <p className="muted small">Le relais public du projet v86 ({PUBLIC_RELAY}) donne accès à Internet :
                    gratuit, partagé, lent et parfois saturé. Quand il est activé, <b>tout le trafic réseau de la machine passe par ce relais</b>
                    (pas vos fichiers, sauf si vous les envoyez vous-même). La machine obtient une adresse IP au démarrage ; si le réseau tombe, lancez
                    <code>sudo ltht-net</code>. Test : <code>curl -I https://deb.debian.org</code>. Vous pouvez utiliser votre propre relais
                    (wsproxy/wisp) en saisissant son URL ci-dessus. Sans réseau, <code>apt</code> affiche une erreur claire.</p>
                <div className="row-buttons">
                    <button className="primary" disabled={!vmChanged} onClick={applyVm}>Appliquer et redémarrer</button>
                    <button onClick={async () => { await machine.saveNow(); await machine.dropSnapshots(); location.reload(); }}>
                        Redémarrer complètement (fichiers conservés)
                    </button>
                </div>
            </section>

            <section className="danger-zone">
                <h3>Réinitialiser la machine</h3>
                <p className="muted">Supprime toutes les modifications et repart de la machine Debian d'origine.</p>
                <button className="danger" onClick={reset}>Réinitialiser la machine...</button>
            </section>
        </div>
    );
}
