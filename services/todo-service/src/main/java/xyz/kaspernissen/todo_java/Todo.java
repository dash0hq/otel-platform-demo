package xyz.kaspernissen.todo_java;
import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@Entity
@Table(name = "todo")
public class Todo {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    @jakarta.validation.constraints.NotBlank(message = "Name cannot be blank")
    private String name;

    // Ticked off in the UI. Existing rows default to not done.
    @Column(nullable = false, columnDefinition = "boolean default false")
    private boolean done;
}