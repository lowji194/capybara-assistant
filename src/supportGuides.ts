export type SupportGuide={title:string;content:string;questions:string[]}
const root='https://theloi.io.vn';
const links={services:'[Dịch vụ]('+root+'/services/)',projects:'[Dự án]('+root+'/projects/)',tools:'[Công cụ]('+root+'/tools/)',contact:'[Liên hệ]('+root+'/contact/)'};
const answers:Record<string,string>={
 'Bạn cung cấp dịch vụ gì?':'### Dịch vụ TheLoi\n\n- Thiết kế website và phần mềm theo yêu cầu.\n- Tự động hóa, bot và Chrome Extension.\n- Tích hợp AI, LLM, MCP; triển khai VPS và Docker.\n\nXem '+links.services+'.',
 'Xem dự án nổi bật':'### Dự án\n\nTempMail Pro, Origin uBlock Pro, HeyZalo, ServerOps MCP và TheLoi DevTools nằm trong danh mục công khai. Xem '+links.projects+'.',
 'Tôi muốn thuê lập trình viên':'### Trao đổi dự án\n\nBạn có thể mô tả yêu cầu, thời gian và ngân sách dự kiến tại '+links.contact+'. Chi phí cần thống nhất sau khi làm rõ phạm vi.',
 'Có những công cụ nào?':'### Công cụ\n\nXem danh sách tiện ích đang được cung cấp tại '+links.tools+'.'
};
export function getSupportGuide(path:string):SupportGuide{const section=path.split('/').filter(Boolean)[0]||'';const title=({services:'Dịch vụ',projects:'Dự án',products:'Sản phẩm',tools:'Công cụ',about:'Giới thiệu',contact:'Liên hệ',dev:'Developer'} as Record<string,string>)[section]||'TheLoi Dev';return {title,content:'### Xin chào! 🦫\n\nMình là Capybara Assistant, trợ lý của TheLoi Dev. Bạn đang xem **'+title+'**. Mình có thể giới thiệu dịch vụ, dự án, công cụ hoặc hướng dẫn bạn liên hệ.',questions:section==='tools'?['Có những công cụ nào?','Bạn cung cấp dịch vụ gì?']:['Bạn cung cấp dịch vụ gì?','Xem dự án nổi bật','Tôi muốn thuê lập trình viên']}}
export function getPresetSupportAnswer(text:string,_guide:SupportGuide){const norm=text.trim().toLocaleLowerCase('vi');return Object.entries(answers).find(([k])=>k.toLocaleLowerCase('vi')===norm)?.[1]||null}

