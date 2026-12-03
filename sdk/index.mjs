export class ShieldClient {
  constructor({baseUrl = 'https://opencrypto-shield-v1.vercel.app', apiKey, timeout = 20000} = {}) {
    const url = new URL(baseUrl);
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost','127.0.0.1'].includes(url.hostname))) throw new Error('HTTPS required');
    this.baseUrl = url.origin; this.apiKey = apiKey; this.timeout = timeout;
  }
  async request(path, body) {
    const headers = {'Content-Type':'application/json'};
    if (this.apiKey) headers.Authorization = `Bearer ${this.apiKey}`;
    const response = await fetch(this.baseUrl + '/api/' + path, {method:body === undefined?'GET':'POST',headers,body:body === undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(this.timeout),redirect:'error'});
    if (!response.ok) throw new Error(`Shield API HTTP ${response.status}`);
    return response.json();
  }
  health(){return this.request('health')}
  scan(input){return this.request('scan',input)}
  drainer(input){return this.request('drainer',input)}
  signature(input){return this.request('signature',input)}
  approvals(input){return this.request('approvals',input)}
  historical(input){return this.request('historical',input)}
  walletDiscovery(input){return this.request('wallet-discovery',input)}
  assetPreview(input){return this.request('asset-simulation',input)}
  executionCheck(input){return this.request('execute-check',input)}
}
