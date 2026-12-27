import {generateZaloWebAutoScript as g,generateZaloWebBatchPayload as p} from '/home/user/so-tay-chu-nhiem/src/utils/zaloWebScript';
const t=(n:string,s:string)=>({student:{name:n,parentPhone:s} as any,records:[],message:'[Lớp 9A1]\nHọc sinh: '+n+'\nVi phạm',date:''});
(globalThis as any).out=[g([t('Dũng <img src=x onerror=window.xss=1>','912345678')],'9/1'),g([t('Một','0911111111'),t('Hai','0922222222'),t('Ba','0933333333')],'9/1'),p([t('Dũng','0912345678')],'9/1')];
