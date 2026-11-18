from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.savings_goal import SavingsGoal
from app.models.users import User
from app.schemas.savings_goal import (
    SavingsGoalCreate,
    SavingsGoalUpdate,
    SavingsGoalResponse
)
from app.api.deps import get_current_user


router = APIRouter()


@router.post("/", response_model=SavingsGoalResponse, status_code=201)
def create_savings_goal(
    data: SavingsGoalCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    if data.current_amount > data.target_amount:
        raise HTTPException(
            status_code=400,
            detail="Current amount cannot exceed target amount"
        )

    goal = SavingsGoal(
        **data.model_dump(),
        user_id=user.id
    )

    db.add(goal)
    db.commit()
    db.refresh(goal)

    return goal


@router.get("/", response_model=list[SavingsGoalResponse])
def get_savings_goals(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    return db.query(SavingsGoal).filter(
        SavingsGoal.user_id == user.id
    ).all()


@router.put("/{goal_id}", response_model=SavingsGoalResponse)
def update_savings_goal(
    goal_id: int,
    data: SavingsGoalUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    goal = db.query(SavingsGoal).filter(
        SavingsGoal.id == goal_id,
        SavingsGoal.user_id == user.id
    ).first()

    if not goal:
        raise HTTPException(
            status_code=404,
            detail="Savings goal not found"
        )

    update_dict = data.model_dump(exclude_unset=True)

    target = update_dict.get("target_amount", goal.target_amount)
    current = update_dict.get("current_amount", goal.current_amount)
    if current is not None and target is not None and current > target:
        raise HTTPException(
            status_code=400,
            detail="Current amount cannot exceed target amount"
        )

    for field, value in update_dict.items():
        setattr(goal, field, value)

    db.commit()
    db.refresh(goal)

    return goal


@router.delete("/{goal_id}")
def delete_savings_goal(
    goal_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    goal = db.query(SavingsGoal).filter(
        SavingsGoal.id == goal_id,
        SavingsGoal.user_id == user.id
    ).first()

    if not goal:
        raise HTTPException(
            status_code=404,
            detail="Savings goal not found"
        )

    db.delete(goal)
    db.commit()

    return {"message": "Savings goal deleted successfully"}