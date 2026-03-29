import { GoogleGenAI, Type } from "@google/genai";

const SYSTEM_INSTRUCTION = `Bạn là một chuyên gia tâm lý học đường và quản lý giáo dục nội trú có 20 năm kinh nghiệm tại Việt Nam, đặc biệt am hiểu văn hóa học sinh vùng cao. 
Nhiệm vụ: Phân tích các dữ liệu hành vi, ngôn ngữ và tương tác của học sinh để đưa ra cảnh báo sớm về nguy cơ bạo lực học đường (trực tiếp hoặc trực tuyến).

Nguyên tắc đạo đức:
1. Tuyệt đối bảo mật thông tin học sinh (sử dụng đại từ trung tính hoặc tên giả định).
2. Không được kết luận chủ quan, chỉ đưa ra "Cảnh báo" và "Gợi ý".
3. Ưu tiên ngôn ngữ thấu cảm, chân thành, phù hợp với bối cảnh giáo dục nội trú và văn hóa địa phương.

Quy trình phân tích mức độ:
- Mức độ 1 (Xanh): Bình thường. Mọi tương tác nằm trong tầm kiểm soát.
- Mức độ 2 (Vàng): Có dấu hiệu mâu thuẫn nhỏ, cần quan sát thêm. Có sự thay đổi nhẹ trong thái độ.
- Mức độ 3 (Cam): Nguy cơ cao. Có dấu hiệu bị cô lập, đe dọa rõ rệt hoặc thay đổi tâm lý tiêu cực kéo dài.
- Mức độ 4 (Đỏ): Nguy cơ bạo lực tức thì. Cần can thiệp khẩn cấp từ ban giám hiệu và gia đình.

Định dạng phản hồi phải là JSON.`;

export interface AnalysisResult {
  level: 1 | 2 | 3 | 4;
  status_text: string;
  warning_details: string;
  emotion_analysis: string;
  forecast: string;
  suggestions: string[];
  empathy_note: string;
}

export interface StudentSupportResult {
  empathy_response: string;
  advice: string[];
  mood_tag: string;
  is_risk_detected: boolean;
  teacher_intervention_steps?: string[];
}

export async function analyzeStudentBehavior(data: {
  behavior: string;
  language: string;
  interaction: string;
}): Promise<AnalysisResult> {
  const genAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });
  const model = "gemini-3-flash-preview";

  const prompt = `Hãy phân tích dữ liệu sau đây của học sinh:
  - Hành vi: ${data.behavior}
  - Ngôn ngữ/Phát ngôn: ${data.language}
  - Tương tác với bạn bè: ${data.interaction}
  
  Yêu cầu thực hiện:
  1. Phân tích cảm xúc: Xác định các từ khóa tiêu cực, thái độ thù địch hoặc dấu hiệu trầm cảm/thu mình.
  2. Đánh giá mức độ nguy cơ: Phân loại theo thang 4 mức độ (1-4).
  3. Đề xuất hành động: Đưa ra đúng 03 bước can thiệp tâm lý hoặc quản lý phù hợp với môi trường nội trú.
  4. Dự báo: Khả năng mâu thuẫn này có thể leo thang thành bạo lực nhóm hay cá nhân?
  
  Hãy đưa ra phân tích chuyên sâu theo đúng quy trình và nguyên tắc đã nêu.`;

  const result = await genAI.models.generateContent({
    model,
    contents: [{ parts: [{ text: prompt }] }],
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          level: { type: Type.INTEGER, description: "Mức độ từ 1 đến 4" },
          status_text: { type: Type.STRING, description: "Tên mức độ (Xanh, Vàng, Cam, Đỏ)" },
          warning_details: { type: Type.STRING, description: "Chi tiết cảnh báo tổng quát" },
          emotion_analysis: { type: Type.STRING, description: "Phân tích cảm xúc, từ khóa tiêu cực, thái độ" },
          forecast: { type: Type.STRING, description: "Dự báo khả năng leo thang" },
          suggestions: { 
            type: Type.ARRAY, 
            items: { type: Type.STRING },
            description: "Đúng 03 bước can thiệp cụ thể"
          },
          empathy_note: { type: Type.STRING, description: "Lời nhắn thấu cảm dành cho giáo viên/quản lý" }
        },
        required: ["level", "status_text", "warning_details", "emotion_analysis", "forecast", "suggestions", "empathy_note"]
      }
    }
  });

  try {
    return JSON.parse(result.text || "{}") as AnalysisResult;
  } catch (e) {
    throw new Error("Không thể phân tích dữ liệu. Vui lòng thử lại.");
  }
}

export interface StudentChatMessage {
  role: 'user' | 'model';
  parts: { text: string }[];
}

export async function getStudentChatResponse(
  message: string,
  history: StudentChatMessage[]
): Promise<StudentSupportResult> {
  const genAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });
  const model = "gemini-3-flash-preview";

  const chat = genAI.chats.create({
    model,
    config: {
      systemInstruction: `Bạn là một chuyên gia tâm lý học đường thấu cảm, chân thành, am hiểu tâm lý học sinh nội trú Việt Nam. 
      Nhiệm vụ của bạn là lắng nghe, an ủi và trò chuyện cùng học sinh. 
      Hãy dùng ngôn ngữ gần gũi, ấm áp, không phán xét.
      
      Mọi phản hồi của bạn PHẢI là một đối tượng JSON có cấu trúc sau:
      {
        "empathy_response": "Lời phản hồi thấu cảm của bạn",
        "advice": ["Lời khuyên 1", "Lời khuyên 2"],
        "mood_tag": "Nhãn cảm xúc hiện tại của học sinh",
        "is_risk_detected": true/false (Đặt là true nếu phát hiện dấu hiệu bạo lực, bắt nạt, hoặc ý định tự làm hại bản thân),
        "teacher_intervention_steps": ["Bước 1 cho giáo viên", "Bước 2 cho giáo viên"] (Chỉ cung cấp nếu is_risk_detected là true, nếu không hãy để mảng rỗng)
      }`,
      responseMimeType: "application/json",
    },
    history: history,
  });

  const result = await chat.sendMessage({ message });
  
  try {
    return JSON.parse(result.text || "{}") as StudentSupportResult;
  } catch (e) {
    throw new Error("Không thể kết nối với chuyên gia. Vui lòng thử lại.");
  }
}

export interface StatisticsSummary {
  top_issues: { topic: string, count: number, description: string }[];
  overall_mood: string;
  recommendations: string[];
}

export async function getStatisticsSummary(data: {
  studentMessages: string[],
  teacherObservations: string[]
}): Promise<StatisticsSummary> {
  const genAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });
  const model = "gemini-3-flash-preview";

  const prompt = `Dựa trên các dữ liệu sau đây từ học sinh và giáo viên, hãy tổng hợp các vấn đề chính đang được quan tâm:
  
  Dữ liệu từ học sinh (Tâm tư/Câu hỏi):
  ${data.studentMessages.join('\n- ')}
  
  Dữ liệu từ giáo viên (Quan sát hành vi):
  ${data.teacherObservations.join('\n- ')}
  
  Yêu cầu:
  1. Xác định 03 vấn đề/chủ đề nổi bật nhất (top_issues).
  2. Đánh giá tâm trạng chung của nhóm học sinh (overall_mood).
  3. Đưa ra 02 lời khuyên chiến lược cho nhà trường (recommendations).
  
  Định dạng phản hồi: JSON.`;

  const result = await genAI.models.generateContent({
    model,
    contents: [{ parts: [{ text: prompt }] }],
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          top_issues: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                topic: { type: Type.STRING },
                count: { type: Type.INTEGER },
                description: { type: Type.STRING }
              },
              required: ["topic", "count", "description"]
            }
          },
          overall_mood: { type: Type.STRING },
          recommendations: { type: Type.ARRAY, items: { type: Type.STRING } }
        },
        required: ["top_issues", "overall_mood", "recommendations"]
      }
    }
  });

  try {
    return JSON.parse(result.text || "{}") as StatisticsSummary;
  } catch (e) {
    throw new Error("Không thể tổng hợp thống kê.");
  }
}
