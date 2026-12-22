import {
  assessmentUnits,
  vacationAssessment,
} from "../controllers/assessment.controller";
import { GraphQLError } from "graphql";
import { hiddenWordsDemo } from "../controllers/hidden-words.controller";
import {
  listenPlaceDemo,
  listenPlacePractice,
} from "../controllers/listen-place.controller";
import {
  meteorDefenseDemo,
  meteorDefensePractice,
} from "../controllers/meteor-defense.controller";
import {
  wordBlastDemo,
  wordBlastPractice,
} from "../controllers/word-blast.controller";
import type { operations } from "../routes/operations";
type Invoke = (
  operation: (typeof operations)[number],
  input?: unknown,
) => Promise<{ status: number; body: any }>;
export const coreTypeDefs = `
 enum AccountRole { visitor student teacher admin }
 type Account { id:ID! displayName:String! firstName:String! email:String! role:AccountRole! level:String! onboardingComplete:Boolean! classId:ID accessibleBookIds:[ID!]! accessibleGameIds:[String!]! assignedGameLevels:JSON! hasClassAccess:Boolean! dailyPoints:Int! totalPoints:Int! sessionsUsedToday:Int! sessionsRemaining:Int provider:String! isMinor:Boolean! }
 type Meeting { id:ID! classId:ID! weekday:Int! startTime:String! endTime:String! }
 type Course { id:ID! name:String! code:String! level:String! groupLetter:String! teacherId:ID! teacher:String! bookId:ID! bookTitle:String! periodId:ID! period:String! startDate:String! endDate:String! monthlyPrice:Float! schedule:[Meeting!]! }
 type Book {id:ID! title:String! series:String! seriesLabel:String! type:String! level:String!}
 input CourseFilter {level:String search:String}
 input LoginInput {usernameOrEmail:String! password:String!}
 input RegistrationInput {name:String! email:String! username:String! password:String!}
 type SignOutResult {ok:Boolean!}
 type HiddenWordsPicture {id:ID! english:String! src:String! alt:String!}
 extend type Query {hiddenWordsDemo:[[HiddenWordsPicture!]!]!}
 type SpeakingLine {id:ID! text:String!}
 type SpeakingGoal {id:ID! label:String! value:String! example:String! fact:String sentence:String fragment:String}
 enum RoleGroup {female male any}
 type RoleProfile {id:ID! portrait:Int! name:String! mood:String! origin:String! home:String! nationality:String! city:String! job:String! phone:String!}
 type SpeakingObjective {title:String! text:String! goals:[ID!]!}
 type SpeakingBrief {level:String! unit:Int! skill:String! title:String! situation:String! objectives:[SpeakingObjective!]! note:String! action:String!}
 type SpeakingScenario {lines:[SpeakingLine!]! goals:[SpeakingGoal!]! profile:RoleProfile! brief:SpeakingBrief!}
 type AssessmentDescription {en:String! es:String!}
 type AssessmentActivity {skill:String! title:String! description:AssessmentDescription! href:String! image:String! portrait:String}
 type AssessmentUnit {level:String! number:Int! name:String! activities:[AssessmentActivity!]!}
 extend type Query {assessmentUnits:[AssessmentUnit!]! vacationAssessment(group:RoleGroup! = any):SpeakingScenario!}
 type ListeningPrompt {word:String! place:String! english:String! spanish:String! audio:String!}
 extend type Query {listenPlaceDemo:[ListeningPrompt!]! listenPlacePractice:[ListeningPrompt!]!}
 type MeteorDemoWord {english:String! spanish:String!}
 extend type Query {meteorDefenseDemo:[[MeteorDemoWord!]!]! meteorDefensePractice:[[MeteorDemoWord!]!]!}
 type WordBlastPrompt {english:String! spanish:String! gaps:[Int!]!}
 extend type Query {wordBlastDemo:[WordBlastPrompt!]! wordBlastPractice:[WordBlastPrompt!]!}
 extend type Query {viewer:Account courseCatalog(filter:CourseFilter):[Course!]! bookCatalog:[Book!]!}
 extend type Mutation {signIn(input:LoginInput!):Account! register(input:RegistrationInput!):Account! signOut:SignOutResult!}
`;
export function coreResolvers(registry: typeof operations, invoke: Invoke) {
  async function execute(path: string, method: string, input?: unknown) {
    const operation = registry.find(
      (o) => o.path === path && o.method === method,
    )!;
    const result = await invoke(operation, input);
    if (result.status >= 400)
      throw new GraphQLError(
        typeof result.body.error === "string"
          ? result.body.error
          : result.body.error?.message || "Operation failed.",
        { extensions: { status: result.status } },
      );
    return result.body;
  }
  return {
    Query: {
      hiddenWordsDemo,
      assessmentUnits,
      vacationAssessment,
      listenPlaceDemo,
      listenPlacePractice,
      meteorDefenseDemo,
      meteorDefensePractice,
      wordBlastDemo,
      wordBlastPractice,
      viewer: async () => (await execute("/api/auth/session", "GET")).session,
      courseCatalog: async (_: unknown, { filter }: any) =>
        (await execute("/api/courses", "GET", { query: filter })).courses,
      bookCatalog: async () => (await execute("/api/books", "GET")).books,
    },
    Mutation: {
      signIn: async (_: unknown, { input }: any) =>
        (await execute("/api/auth/login", "POST", { body: input })).session,
      register: async (_: unknown, { input }: any) =>
        (await execute("/api/auth/signup", "POST", { body: input })).session,
      signOut: async () => execute("/api/auth/logout", "POST"),
    },
    Course: Object.fromEntries(
      Object.entries({
        groupLetter: "group_letter",
        teacherId: "teacher_id",
        bookId: "book_id",
        bookTitle: "book_title",
        periodId: "period_id",
        startDate: "start_date",
        endDate: "end_date",
        monthlyPrice: "monthly_price",
      }).map(([field, column]) => [field, (course: any) => course[column]]),
    ),
    Meeting: {
      classId: (meeting: any) => meeting.class_id,
      startTime: (meeting: any) => meeting.start_time,
      endTime: (meeting: any) => meeting.end_time,
    },
  };
}
