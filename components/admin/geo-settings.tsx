"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { GeoDetails } from "@/lib/geo-update";
import { ConfirmDialog } from "./confirm-dialog";
import g from "./geo-settings.module.css";

const endpoint = "/api/admin/geo";
type Result = { settings?:GeoDetails; result?:string; sample?:boolean; region?:{country?:string; province?:string} };
async function api(payload?: Record<string,string>, chunk?: Blob, upload?: Record<string,string>): Promise<Result> {
  const res = await fetch(endpoint, {
    method:payload || chunk ? "POST" : "GET", cache:"no-store",
    headers:{"x-atlas-geo":"1","content-type":chunk?"application/octet-stream":"application/json",...upload},
    body:chunk ?? (payload && JSON.stringify(payload)), signal:AbortSignal.timeout(150000)
  });
  const data = await res.json().catch(()=>null);
  if (!res.ok || !data) throw new Error(data?.error || (res.status===413 ? "limit" : "failed"));
  return data;
}

export function GeoSettings({ zh, provinceName }: { zh:boolean; provinceName:(code:string)=>string }) {
  const t = (cn:string,en:string) => zh ? cn : en;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [state,setState] = useState<GeoDetails>();
  const [task,setTask] = useState("");
  const [progress,setProgress] = useState(0);
  const [edit,setEdit] = useState(false);
  const [removing,setRemoving] = useState(false);
  const [feedback,setFeedback] = useState<{text:string; error?:boolean}>();
  const picker = useRef<HTMLInputElement>(null);
  const ip = useRef<HTMLInputElement>(null);
  const account = useRef<HTMLInputElement>(null);
  const license = useRef<HTMLInputElement>(null);
  const busy = !!task || !!state?.installing;
  useEffect(()=>{
    if (!open || !state?.installing) return;
    let disposed = false;
    const timer = setTimeout(()=>{
      void api().then(({settings})=>{
        if (disposed || !settings) return;
        setState(settings);
        if (!settings.installing) router.refresh();
      }).catch(()=>{
        if (disposed) return;
        setState(undefined);
        setFeedback({error:true,text:zh?"暂时无法读取安装状态，请重新检测。":"Could not read installation status. Check again."});
      });
    },1500);
    return ()=>{disposed=true;clearTimeout(timer);};
  },[open,state,router,zh]);
  const time = (n?: number) => n ? new Date(n).toLocaleString(zh?"zh-CN":"en-GB",{
    timeZone:"Asia/Shanghai",dateStyle:"medium",timeStyle:"short"
  }) : "—";
  const errors: Record<string,string> = {
    license:t("授权未通过，请核对账户 ID、许可密钥和 GeoLite2 City 下载权限。","Check the account ID, license key and GeoLite2 City permissions."),
    input:t("请填写数字账户 ID 和完整的许可密钥。","Enter a numeric account ID and a complete license key."),
    session:t("登录已过期，请重新登录。","Sign in again to continue."),
    quota:t("下载次数已达上限，请稍后再试。","Download limit reached. Try later."),
    ip:t("请填写有效的公网 IPv4 或 IPv6 地址。","Enter a public IPv4 or IPv6 address."),
    size:t("文件为空或超过 160 MB。","The file is empty or exceeds 160 MB."),
    limit:t("服务器限制了上传大小，请检查反代设置。","Check the proxy upload limit."),
    invalid:t("文件无法读取，请上传完整的 City 地域库。","Choose a complete City database."),
    freeDownload:t("下载未完成。请重试，或在高级设置中手动上传地域库。","Download failed. Retry or upload a database in Advanced settings."),
    switchProvider:t("请先停用当前自动更新，再更换地域库来源。","Turn off automatic updates before changing providers."),
    older:t("版本早于当前地域库，已保留原文件。","This version is older. The current database was kept."),
    busy:t("正在更新地域库，请稍后重新检测。","An update is in progress. Check again shortly."),
    edition:t("当前为 GeoIP2 City，请手动更新以保留付费版本。","Update GeoIP2 City manually to keep the paid edition."),
    interrupted:t("上传已中断，请重新选择文件。","Upload interrupted. Select the file again."),
    locked:t("无法解密保存的授权，请重新配置。","Saved credentials cannot be decrypted. Reconnect."),
    download:t("下载失败，请检查服务器能否连接 MaxMind 和下载存储服务。","Download failed. Check server access to MaxMind and its storage service."),
    redirect:t("下载地址未通过验证，已停止更新。","The download destination could not be verified."),
    failed:t("操作未完成，请检查网络和数据目录权限后重试。","Check connectivity and data directory permissions, then retry.")
  };
  const db = state?.database;
  const proxy = state?.proxy;
  const real = proxy?.trusted && proxy.address==="public";
  const free = state?.provider==="dbip";
  const dbip = db?.name==="DBIP-City-Lite";
  const canInstall = (!db?.name || dbip) && !state?.configured && !state?.locked;
  const test = state?.test;
  const country = test && "country" in test ? test.country : undefined;
  const province = test && "province" in test ? test.province : undefined;
  const region = country && new Intl.DisplayNames(zh?"zh-CN":"en",{type:"region"}).of(country);
  const ready = real && !state?.sample && !!region;
  async function run(action:string, file?:File) {
    if (busy) return;
    setTask(action);setFeedback(undefined);setProgress(0);
    try {
      let answer: Result = {};
      if (file) {
        if (!file.size || file.size > 160*1024*1024) throw new Error("size");
        if (!/\.(mmdb(\.gz)?|tar\.gz|tgz)$/i.test(file.name)) throw new Error("invalid");
        const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), b=>b.toString(16).padStart(2,"0")).join("");
        const piece = 768 * 1024;
        for (let start=0;start<file.size;start+=piece) {
          answer = await api(undefined,file.slice(start,start+piece),{
            "x-upload-id":id,"x-upload-size":String(file.size),"x-upload-offset":String(start),
            "x-upload-format":/\.mmdb\.gz$/i.test(file.name)?"mmdb.gz":"auto"
          });
          setProgress(Math.min(100,Math.floor(100*(start+piece)/file.size)));
        }
      } else if (action==="enable") {
        answer = await api({action,account:account.current!.value,key:license.current!.value});
        setEdit(false);
      } else if (action==="test") {
        const manual = ip.current!.value.trim();
        answer = await api({action,ip:manual});
        const {country,province} = answer.region || {};
        const title = answer.sample ? t("示例地址","Sample address") : manual ? t("指定地址","Entered address") : t("当前访问","Current request");
        const place = country ? new Intl.DisplayNames(zh?"zh-CN":"en",{type:"region"}).of(country) : t("未匹配地区","No matching region");
        setFeedback({text:title+" · "+place+(province?" · "+provinceName(province):""),error:!country});
        return;
      } else answer = await api(action==="check" ? undefined : {action});
      if (!answer.settings) throw new Error("failed");
      setState(answer.settings);
      if (answer.settings.database.name==="GeoIP2-City") setEdit(false);
      setRemoving(false);
      if (action==="check") return;
      if (action==="free") { if (!answer.settings.installing) router.refresh(); return; }
      const messages:Record<string,string> = {
        installed:t("已安装，解析检查已完成。","Installed. Lookup checked."),
        updated:t("地域库已更新，自动更新已开启。","Database updated. Automatic updates are on."),
        current:t("已是最新版本，自动更新已开启。","Up to date. Automatic updates are on."),
        removed:t("已停用自动更新，保留现有地域库。","Automatic updates are off. Your database was kept.")
      };
      setFeedback({text:messages[answer.result!]});
      router.refresh();
    } catch (e) {
      setFeedback({text:errors[e instanceof Error ? e.message : ""] || errors.failed,error:true});
    } finally { setTask(""); }
  }
  return <>
    <button type="button" className={g.launch} onClick={()=>{
      setOpen(true);setEdit(false);setRemoving(false);setState(undefined);void run("check");
    }}>{t("地域统计设置","Location settings")} →</button>
    {open && <ConfirmDialog wide hideConfirm busy={!!task} title={t("地域统计设置","Location settings")}
      description={t("在服务器上解析地区，统计中不保存原始 IP。","Lookups stay on your server. Analytics does not store raw IPs.")}
      confirmLabel="" cancelLabel={t("完成","Done")} onCancel={()=>setOpen(false)} onConfirm={()=>{}}>
      <div className={g.settings}>
        {state && db && proxy && <>
          <div className={g.overview} data-ready={ready}>
            <span aria-hidden="true">{ready?"✓":db.name?"2":"1"}</span>
            <div>
              <strong>{ready?t("地域统计已就绪","Location tracking is ready"):
                !db.name?t("先安装地域库","Install a location database"):
                !real?t("还需要访客地址","Visitor addresses needed"):t("当前地址未匹配到地区","No match for this address")}</strong>
              <p>{ready?t("当前访问：","Current location: ")+(region || "")+(province?" · "+provinceName(province):""):
                !db.name?t("安装后自动检查，无需手动输入 IP。","We’ll run a lookup automatically. No IP needed."):
                !real?t("地域库已安装。接通访客地址后，新浏览才会显示地区。","The database is installed. Forward visitor addresses to locate new views."):
                t("已收到公网地址。可在高级设置中测试其他地址。","A public address was received. Try another in Advanced settings.")}</p>
            </div>
          </div>
          <section className={g.step}>
            <h3>{t("地域库","Location database")}</h3>
            {db.name && <>
              <p className={g.status} data-ok>{dbip?"DB-IP City Lite":db.name} · {new Date(db.version!).toISOString().slice(0,10)}</p>
              {state.configured && <p>{state.failure?errors[state.failure]||errors.failed:t("自动更新已开启","Automatic updates on")}</p>}
            </>}
            {canInstall && <>
              {!db.name && <p>{t("无需注册，每月更新，约 60 MB。","No account needed. Updated monthly, about 60 MB.")}</p>}
              <button type="button" className={g.solid} disabled={busy} onClick={()=>run("free")}>
                {state.installing?t("正在下载并校验…","Downloading and verifying…")+(state.progress?" "+state.progress+"%":""):dbip?t("开启自动更新","Enable automatic updates"):t("一键安装免费地域库","Install free database")}
              </button>
            </>}
            {state.installing && <p role="status">{t("安装在后台继续，可以先关闭此窗口。","Installation continues if you close this window.")}</p>}
            {state.installError && !state.installing && canInstall && <p role="alert" className={g.error}>{errors.freeDownload}</p>}
            {(canInstall || dbip) && <p><a href="https://db-ip.com/" target="_blank" rel="noopener noreferrer">DB-IP</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>{canInstall?t(" · 安装后自动更新"," · Updates automatically"):""}</p>}
            {state.sample && db.name && <p>{region?t("示例地址解析成功：","Sample lookup passed: ")+region:t("示例地址未匹配到地区。","No match for the sample address.")}</p>}
          </section>
          <section className={g.step}>
            <div className={g.row}>
              <h3>{t("访客地址","Visitor addresses")}</h3>
              <button type="button" disabled={busy} onClick={()=>run("check")}>{task==="check"?t("检测中…","Checking…"):t("重新检测","Check again")}</button>
            </div>
            <p className={g.status} data-ok={real}>{real?t("已收到公网地址","Public address received"):
              !proxy.trusted?t("尚未启用。仅本地预览可以跳过。","Not enabled. Skip this for a local preview."):
              t("还没有收到公网地址，请通过网站域名重新检测。","No public address received. Check again on your public domain.")}</p>
            {!real && <details><summary>{t("上线时需要做什么？","What do I need for a live site?")}</summary>
              <p>{t("请网站管理员确认：代理用访客的真实地址覆盖 X-Real-IP，且外部无法绕过代理直连网站服务。使用 CDN 时也要核对真实地址。","Ask your host to overwrite X-Real-IP with the real visitor address and prevent direct public access to the app. Check the client address behind any CDN.")}</p>
              <p>{t("确认后，设置以下环境变量，重启应用或重建容器，再点「重新检测」。","Once verified, set this environment variable, restart the app or recreate the container and check again.")}</p>
              <code>NAV_TRUST_PROXY=true</code>
            </details>}
          </section>
        </>}
        {!state && !busy && <button onClick={()=>run("check")}>{t("重新检测","Check again")}</button>}
        {state && db && <details className={g.advanced}>
          <summary>{t("高级设置","Advanced settings")}</summary>
          <div className={g.block}>
            <div className={g.row}><h3>{t("手动安装","Manual installation")}</h3>
              <button disabled={busy} onClick={()=>picker.current?.click()}>{task==="upload"?t("上传中 ","Uploading ")+progress+"%":db.name?t("替换文件","Replace file"):t("上传文件","Upload file")}</button>
              <input hidden type="file" ref={picker} accept=".mmdb,.mmdb.gz,.tar.gz,.tgz" onChange={e=>{
                const f=e.target.files?.[0];e.target.value="";if(f) void run("upload",f);
              }}/>
            </div>
            {db.installed && <p>{t("安装时间","Installed")} · {time(db.installed)} (UTC+8)</p>}
            <p><a href="https://db-ip.com/db/download/ip-to-city-lite" target="_blank" rel="noopener noreferrer">DB-IP ↗</a> · <a href="https://www.maxmind.com/en/accounts/current/geoip/downloads" target="_blank" rel="noopener noreferrer">MaxMind ↗</a> · .mmdb / .mmdb.gz / .tar.gz · ≤ 160 MB</p>
          </div>
          <div className={g.block}>
            <div className={g.row}><h3>{t("IP 地址","IP address")}</h3></div>
            <div className={g.test}>
              <input ref={ip} aria-label={t("公网 IP（可选）","Public IP (optional)")} autoComplete="off" placeholder={real?t("留空测试当前访问","Blank: current request"):t("留空使用示例地址","Blank: sample address")} maxLength={45}/>
              <button disabled={busy || !db.name} onClick={()=>run("test")}>{t("测试解析","Test lookup")}</button>
            </div>
            {!db.name && <p>{t("安装地域库后可测试，无需开启代理信任。","Install a database to test. Proxy trust is optional for this test.")}</p>}
            {!real && db.name && <p>{t("示例仅验证地域库，不代表反代已生效。","The sample checks the database only, not proxy trust.")}</p>}
          </div>
          <div className={g.block}>
            <div className={g.row}><h3>{t("自动更新","Automatic updates")}</h3>
              <button disabled={busy || db.name==="GeoIP2-City"} onClick={()=>{setEdit(!edit);setRemoving(false);setFeedback(undefined);}}>{edit?t("取消","Cancel"):free?t("改用 MaxMind","Use MaxMind"):state.configured?t("更换授权","Replace"):t("配置授权","Connect")}</button>
            </div>
            {state.locked && <p className={g.error}>{errors.locked}</p>}
            {db.name==="GeoIP2-City"?<p>{errors.edition}</p>:state.configured ? <>
              <p className={g.status} data-ok={!state.failure}>{t("每天检查 · 上次检查 ","Daily · Last check ")}{time(state.checked)}</p>
              {state.failure && <p className={g.error}>{errors[state.failure] || errors.failed}</p>}
            </> : <p>{t("可选。授权后立即安装 GeoLite2 City，此后每天检查新版本。","Optional. Install GeoLite2 City now and check daily for updates.")}</p>}
            {edit ? <form autoComplete="off" onSubmit={e=>{e.preventDefault();void run("enable");}}>
              <label>{t("账户 ID","Account ID")}<input ref={account} required inputMode="numeric" autoComplete="off" maxLength={16}/></label>
              <label>{t("许可密钥","License key")}<input ref={license} type="password" required autoComplete="new-password" maxLength={256}/></label>
              <div className={g.row}><a href="https://www.maxmind.com/en/accounts/current/license-key" target="_blank" rel="noopener noreferrer">{t("获取 MaxMind 授权","Get a MaxMind key")} ↗</a>
                <button className={g.solid} disabled={busy} type="submit">{t("验证并开启","Verify & enable")}</button></div>
            </form> : (state.configured || state.locked) && <div className={g.row}>
              {removing ? <button disabled={busy} onClick={()=>setRemoving(false)}>{t("取消","Cancel")}</button> :
                <button disabled={busy || state.locked || db.name==="GeoIP2-City"} onClick={()=>run("sync")}>{t("立即更新","Update now")}</button>}
              <button disabled={busy} onClick={()=>removing?run("remove"):setRemoving(true)}>{removing?free?t("确认停用","Confirm"):t("确认停用并删除授权","Confirm removal"):free?t("停用自动更新","Disable updates"):t("停用并删除授权","Disconnect")}</button>
            </div>}
          </div>
        </details>}
        {(feedback || task) && <div role="status" className={g.notice} data-error={!!feedback?.error}>
          {feedback?.text || (task==="upload"?t("正在上传并校验… ","Uploading and validating… ")+progress+"%":
            task==="sync"||task==="enable"?t("正在验证并下载，原地域库仍可使用…","Verifying and downloading. The current database remains active…"):t("处理中…","Working…"))}
        </div>}
      </div>
    </ConfirmDialog>}
  </>;
}
