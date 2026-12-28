import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import ProgressionTargetControls from "./ProgressionTargetControls";
import { newProject } from "./progressionProject";

it("reduces target level and recalculates allocated points without mutating the old target", () => {
    const target = {
        name: "Mag",
        characterLevel: 20,
        payload: {
            build: {
                characterConfig: { level: 20, spentPoints: { Siła: 20 } },
                requestData: { slots: {}, characterStats: { Siła: 30 } },
            },
        },
    };
    const selectSource = vi.fn();
    const View = () => {
        const [project, update] = useState({ ...newProject(), target });
        return (
            <>
                <ProgressionTargetControls
                    project={project}
                    update={update}
                    builds={[{ id: "saved", name: "Łucznik" }]}
                    selectSource={selectSource}
                    fileInput={null}
                    loadBuildFile={() => {}}
                />
                <output aria-label="project">{JSON.stringify(project)}</output>
            </>
        );
    };
    render(<View />);
    fireEvent.change(screen.getByLabelText("Docelowy build"), { target: { value: "build:saved" } });
    expect(selectSource).toHaveBeenCalledWith("build:saved");
    fireEvent.change(screen.getByLabelText("Profesja"), { target: { value: "ARCHER" } });
    const level = screen.getByLabelText("Poziom celu");
    fireEvent.change(level, { target: { value: "3" } });
    fireEvent.blur(level);
    const project = JSON.parse(screen.getByLabelText("project").textContent);
    expect(project.characterClass).toBe("ARCHER");
    expect(project.target.characterLevel).toBe(3);
    expect(project.target.payload.build.characterConfig).toEqual({
        level: 3,
        spentPoints: { Siła: 8 },
    });
    expect(project.target.payload.build.requestData.characterStats.Siła).toBe(18);
    expect(target.characterLevel).toBe(20);
    expect(target.payload.build.characterConfig.spentPoints.Siła).toBe(20);
});
