import { machine } from "../../vm/machine";
import { useMachineStatus } from "../hooks";
import { formatSize, runInTerminal } from "../actions";

export function AboutApp() {
    const status = useMachineStatus();
    const m = machine.manifest;
    const b = machine.bootStats;
    const ready = status.phase === "ready";
    const cmd = (c: string) => (
        <button className="cmd" disabled={!ready} onClick={() => runInTerminal(c)} title="Taper cette commande dans le terminal">
            <code>{c}</code>
        </button>
    );
    return (
        <div className="app-about scroll">
            <h2>DebianVM — une vraie machine Linux dans le navigateur</h2>
            <p>
                C'est un vrai système <b>Debian GNU/Linux 12 (bookworm), architecture i386 (32 bits)</b>, qui fonctionne dans le
                navigateur grâce à l'émulateur x86 <a href="https://github.com/copy/v86" target="_blank" rel="noreferrer">v86</a> (WebAssembly).
                Rien à installer. Toutes les commandes sont de vrais programmes Linux : les résultats et les messages d'erreur
                sont exactement ceux d'une machine Debian. Les thèmes Ubuntu, Kali et Fedora ne changent que les couleurs.
            </p>
            <p>Utilisateur : <code>student</code> (droits d'administration avec <code>sudo</code>). Le bureau affiche le contenu du dossier <code>~/Desktop</code>.</p>

            <h3>Essayer quelques commandes</h3>
            {cmd("whoami && pwd && ls -la")}
            {cmd("cat /etc/os-release")}
            {cmd("mkdir ~/Desktop/mon-dossier")}
            {cmd("sudo whoami")}

            <h3>Raccourcis</h3>
            <ul className="small">
                <li>Terminal : Ctrl+C interrompt, Ctrl+D termine la saisie (EOF), Ctrl+Z suspend (puis <code>fg</code>), ↑/↓ historique, Tab complète.</li>
                <li>Copier / coller dans le terminal : Ctrl+Maj+C / Ctrl+Maj+V. Taille du texte : Ctrl+= / Ctrl+-.</li>
                <li>Éditeur : Ctrl+S enregistre, Ctrl+F recherche, Ctrl+Z annule.</li>
                <li>Fichiers : F2 renomme, Suppr supprime, Ctrl+H affiche les fichiers cachés, glisser-déposer pour déplacer ou envoyer.</li>
            </ul>

            <h3>Informations sur la machine</h3>
            <table className="kv small">
                <tbody>
                    <tr><td>État</td><td>{status.message}</td></tr>
                    <tr><td>Version de l'image</td><td className="mono">{m ? `${m.version} (${m.created.slice(0, 10)})` : "?"}</td></tr>
                    <tr><td>Taille de l'image</td><td>{m ? `${m.files} fichiers, ${formatSize(m.size)} (compressé ${formatSize(m.compressed)}, téléchargé à la demande)` : "?"}</td></tr>
                    <tr><td>Mémoire de la machine</td><td>{machine.settings.memoryMB} Mo</td></tr>
                    <tr><td>Dernier démarrage</td><td>{b ? `${(b.totalMs / 1000).toFixed(2)} s (${b.mode === "restore" ? "restauration" : "démarrage complet"})` : "-"}</td></tr>
                    {b && <tr><td>Détails (ms)</td><td className="mono">{Object.entries(b.detail).map(([k, v]) => `${k}=${v}`).join("  ")}</td></tr>}
                </tbody>
            </table>

            <h3>Logiciels libres et licences</h3>
            <ul className="small">
                <li>v86 (BSD-2-Clause), émulateur x86, © Fabian Hemmer et contributeurs. SeaBIOS (LGPLv3), VGABIOS (LGPLv2.1).</li>
                <li>Debian GNU/Linux 12 : chaque paquet a sa licence, voir <code>/usr/share/doc/*/copyright</code> dans la machine.
                    Noyau Linux (GPLv2). Sources sur <a href="https://sources.debian.org/" target="_blank" rel="noreferrer">sources.debian.org</a> et snapshot.debian.org.</li>
                <li>xterm.js (MIT), CodeMirror 6 (MIT), React (MIT), fflate (MIT), Workbox (MIT).</li>
                <li>DebianVM est basé sur TuxLab, développé par <a href="https://github.com/h2n07" target="_blank" rel="noreferrer">h2n07</a>, code source sur <a href="https://github.com/h2n07/tuxlab" target="_blank" rel="noreferrer">github.com/h2n07/tuxlab</a> (MIT). Version française adaptée pour la classe.</li>
                <li>Ce n'est pas un produit de Debian, Canonical, Offensive Security ou Red Hat.</li>
            </ul>
        </div>
    );
}

export function LogApp() {
    useMachineStatus();
    return (
        <div className="app-log">
            <div className="toolbar small">
                <span className="muted">Journal du port série ttyS0 (messages du noyau au démarrage complet, agent de contrôle)</span>
            </div>
            <pre className="log scroll">{machine.serialLog || "(vide : la machine a été restaurée, il n'y a donc pas de journal de démarrage)"}</pre>
        </div>
    );
}
