import type { DescriptionError } from "./description-model";

const messages: Record<DescriptionError, [string, string]> = {
  endpoint: ["请填写不含查询参数的公网 HTTPS 接口地址。", "Enter a public HTTPS base URL without query parameters."],
  key: ["请为当前接口填写密钥，或选择沿用已保存的密钥。", "Enter a key for this endpoint or select the saved key if available."],
  model: ["请选择模型或填写有效的模型 ID。", "Choose a model or enter its ID."],
  auth: ["已连接到网关，但未通过授权。请核对密钥和接口权限。", "Gateway reached. Check the key and its permissions."],
  "not-found": ["接口或模型不存在，请核对协议、地址和模型 ID。", "Check the protocol, endpoint and model ID."],
  limited: ["额度不足或请求过于频繁，请检查余额或稍后再试。", "Check your quota or try again later."],
  timeout: ["响应超时，请稍后重试或选择更快的模型。", "Request timed out. Try again or use a faster model."],
  dns: ["服务器无法解析接口域名，请核对域名和服务器的 DNS。", "The server could not resolve the API hostname. Check the hostname and DNS."],
  blocked: ["接口地址指向内网或保留地址，请改用公网 HTTPS 接口。", "The endpoint resolves to a private or reserved address. Use a public HTTPS endpoint."],
  "proxy-required": ["域名解析为代理虚拟地址，请在服务器上为这个接口配置模型代理或使用真实 DNS。", "DNS returned a synthetic address. Configure the model proxy for this base URL or use public DNS."],
  "proxy-unavailable": ["本机代理未能连接网关，请检查代理是否运行、端口是否正确。", "The local proxy could not reach the gateway. Check the proxy and its port."],
  tls: ["安全连接失败，请检查网关域名和证书。", "TLS verification failed. Check the gateway hostname and certificate."],
  network: ["域名已解析，但未能连上接口，请检查服务状态和网络。", "DNS resolved, but the connection failed. Check the service and network."],
  "invalid-response": ["返回内容无法解析，请核对协议和模型类型。", "Unexpected response. Check the protocol and model type."],
  unsupported: ["服务不支持该请求，请确认协议和模型类型。", "Request unsupported. Check protocol and model type."],
  provider: ["服务暂不可用，请稍后重试。", "Provider unavailable. Try again later."],
  disabled: ["请重新登录或检查模型设置。", "Sign in again or check model settings."],
  invalid: ["请填写有效网址。", "Enter a valid website address."],
  busy: ["已有请求在处理，请稍后再试。", "Too many requests. Try again shortly."],
  format: ["重写后仍不符合单句要求，请换个模型或手动填写。", "The rewrite still failed the single-sentence check. Try a different model or write it yourself."],
  insufficient: ["信息不足，请补充站名或用途后重试。", "Add the site name or its purpose and try again."],
  failed: ["操作未完成，请检查登录状态和后台配置。", "Check your session and settings."]
};

export function modelMessage(reason: DescriptionError, english: boolean) {
  return messages[reason][english ? 1 : 0];
}
