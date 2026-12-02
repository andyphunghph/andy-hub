// Danh sách màn hình. Thứ tự ở đây = thứ tự trong menu.
import type { AppModule } from "../app/ctx";
import { todayModule } from "./today/Today";
import { notesModule } from "./notes/Notes";
import { lessonsModule } from "./lessons/Lessons";
import { habitsModule } from "./habits/Habits";
import { libraryModule } from "./library/Library";
import { filesModule } from "./files/Files";

export const MODULES: AppModule[] = [todayModule, notesModule, lessonsModule, habitsModule, libraryModule, filesModule];
